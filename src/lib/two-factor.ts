import "server-only";
import { randomInt } from "node:crypto";
import { checkCode } from "./auth-codes";
import { decrypt, keyedHash } from "./crypto";
import { prisma } from "./prisma";
import { TOO_MANY, allow, clearLimit } from "./rate-limit";
import { logSecurity } from "./security-events";
import { totpStep } from "./totp";

const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const recoveryHash = (userId: string, code: string) => keyedHash("recovery", `${userId}:${code}`);
const normalize = (code: string) => code.toUpperCase().replace(/[^A-Z0-9]/g, "");

// Codes de secours : montrés une seule fois, seules leurs empreintes sont gardées.
export function newRecoveryCodes(userId: string) {
  const codes = Array.from({ length: 10 }, () => Array.from({ length: 10 }, () => ALPHABET[randomInt(ALPHABET.length)]).join(""));
  return { codes: codes.map((c) => `${c.slice(0, 5)}-${c.slice(5)}`), hashes: codes.map((c) => recoveryHash(userId, c)) };
}

export async function checkTotp(userId: string, encrypted: string | null, code: string) {
  const secret = encrypted && decrypt(encrypted);
  const step = secret && /^\d{6}$/.test(code) ? totpStep(secret, code) : null;
  if (step === null) return false;
  const used = await prisma.user.updateMany({ where: { id: userId, OR: [{ totpLastStep: null }, { totpLastStep: { lt: step } }] }, data: { totpLastStep: step } });
  return used.count === 1;
}

// Vérifie le second facteur (application, e-mail ou code de secours). null = accepté.
export async function checkSecondFactor(userId: string, input: string): Promise<string | null> {
  if (!(await allow("2fa", userId, 10, 15 * 60))) return TOO_MANY;
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { id: true, email: true, twoFactor: true, totpSecret: true } });
  const code = normalize(input.slice(0, 40));
  let valid = false;
  if (/^\d{6}$/.test(code)) {
    valid = user.twoFactor === "APP" ? await checkTotp(userId, user.totpSecret, code) : (await checkCode(userId, "TWO_FACTOR", code)) !== null;
  } else if (code.length === 10) {
    const hash = recoveryHash(userId, code);
    valid = (await prisma.$executeRaw`UPDATE "User" SET "recoveryCodes" = array_remove("recoveryCodes", ${hash}) WHERE "id" = ${userId} AND ${hash} = ANY("recoveryCodes")`) === 1;
    if (valid) await logSecurity(user, "RECOVERY_USED");
  }
  if (!valid) return "Code incorrect ou expiré.";
  await clearLimit("2fa", userId);
  return null;
}
