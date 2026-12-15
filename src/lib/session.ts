import "server-only";
import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { clientInfo } from "./client-info";
import { keyedHash, safeEqual, sha256 } from "./crypto";
import { prisma } from "./prisma";

// Sessions enregistrées en base : chacune peut être fermée à distance.

const COOKIE = "sado_session";
const PENDING_COOKIE = "sado_2fa";
const DAY = 24 * 60 * 60 * 1000;
const LIFETIME = 30 * DAY;
const PENDING_LIFETIME = 10 * 60 * 1000;

const cookieOptions = (ms: number) =>
  ({ httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: Math.floor(ms / 1000) }) as const;

export async function createSession(userId: string) {
  const token = randomBytes(32).toString("base64url");
  const { ip, device } = await clientInfo();
  await prisma.session.create({ data: { userId, tokenHash: sha256(token), ip, device, expiresAt: new Date(Date.now() + LIFETIME) } });
  const jar = await cookies();
  jar.set(COOKIE, token, cookieOptions(LIFETIME));
  jar.delete(PENDING_COOKIE);
}

export async function readSession() {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const session = await prisma.session.findUnique({
    where: { tokenHash: sha256(token) },
    select: {
      id: true,
      expiresAt: true,
      lastSeenAt: true,
      confirmedAt: true,
      user: { select: { id: true, name: true, email: true, role: true, emailVerifiedAt: true, twoFactor: true } },
    },
  });
  if (!session || session.expiresAt < new Date()) return null;
  if (Date.now() - session.lastSeenAt.getTime() > 60 * 60 * 1000) {
    await prisma.session.updateMany({ where: { id: session.id }, data: { lastSeenAt: new Date() } });
  }
  return session;
}

export async function deleteSession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await prisma.session.deleteMany({ where: { tokenHash: sha256(token) } });
  jar.delete(COOKIE);
}

// Ferme les autres appareils (tous si keepId est absent).
export async function revokeSessions(userId: string, keepId?: string) {
  const { count } = await prisma.session.deleteMany({ where: { userId, ...(keepId ? { id: { not: keepId } } : {}) } });
  return count;
}

// Entre le mot de passe et le code de double authentification : preuve signée, valable
// 10 minutes, qui ne donne accès à rien et tombe si le mot de passe change.
const pendingProof = (userId: string, expires: string, passwordHash: string) => keyedHash("2fa-pending", `${userId}:${expires}:${passwordHash}`);

export async function startPendingLogin(user: { id: string; passwordHash: string }) {
  const expires = String(Date.now() + PENDING_LIFETIME);
  (await cookies()).set(PENDING_COOKIE, `${user.id}.${expires}.${pendingProof(user.id, expires, user.passwordHash)}`, cookieOptions(PENDING_LIFETIME));
}

export async function readPendingLogin() {
  const [userId, expires, proof] = ((await cookies()).get(PENDING_COOKIE)?.value ?? "").split(".");
  if (!userId || !expires || !proof || !(Number(expires) > Date.now())) return null;
  const user = await prisma.user.findUnique({ where: { id: userId } });
  return user?.twoFactor && safeEqual(proof, pendingProof(userId, expires, user.passwordHash)) ? user : null;
}
