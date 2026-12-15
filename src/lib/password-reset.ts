import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { prisma } from "./prisma";

// Lien de réinitialisation valable 1 heure. La signature dépend du mot de passe
// actuel : dès qu'il change, le lien ne marche plus (usage unique, sans table dédiée).

const LIFETIME_MS = 60 * 60 * 1000;

function sign(userId: string, expires: string, passwordHash: string) {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) throw new Error("AUTH_SECRET manquant ou trop court (32 caractères minimum).");
  return createHmac("sha256", secret).update(`password-reset:${userId}:${expires}:${passwordHash}`).digest("base64url");
}

export function createResetToken(user: { id: string; passwordHash: string }) {
  const expires = String(Date.now() + LIFETIME_MS);
  return `${user.id}.${expires}.${sign(user.id, expires, user.passwordHash)}`;
}

export async function verifyResetToken(token: string) {
  const [userId, expires, signature] = token.split(".");
  if (!userId || !expires || !signature || !(Number(expires) > Date.now())) return null;
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, passwordHash: true } });
  if (!user) return null;
  const expected = Buffer.from(sign(user.id, expires, user.passwordHash));
  const given = Buffer.from(signature);
  return expected.length === given.length && timingSafeEqual(expected, given) ? user : null;
}
