import "server-only";
import { keyedHash, safeEqual } from "./crypto";
import { prisma } from "./prisma";

// Lien de réinitialisation valable 1 heure. La signature dépend du mot de passe
// actuel : dès qu'il change, le lien ne marche plus (usage unique, sans table dédiée).

const LIFETIME_MS = 60 * 60 * 1000;

type ResetUser = { id: string; email: string; passwordHash: string };

const sign = (user: ResetUser, expires: string) => keyedHash("password-reset", `${user.id}:${expires}:${user.email}:${user.passwordHash}`);

export function createResetToken(user: ResetUser) {
  const expires = String(Date.now() + LIFETIME_MS);
  return `${user.id}.${expires}.${sign(user, expires)}`;
}

export async function verifyResetToken(token: string) {
  const [userId, expires, signature] = token.split(".");
  if (!userId || !expires || !signature || !(Number(expires) > Date.now())) return null;
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, name: true, email: true, passwordHash: true, emailVerifiedAt: true } });
  return user && safeEqual(signature, sign(user, expires)) ? user : null;
}
