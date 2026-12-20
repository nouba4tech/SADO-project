import "server-only";
import { randomInt } from "node:crypto";
import type { CodePurpose } from "@prisma/client";
import { keyedHash, safeEqual } from "./crypto";
import { emailConfigured, sendEmail } from "./email";
import { prisma } from "./prisma";
import { allow } from "./rate-limit";

// Codes envoyés par e-mail : 10 minutes, 5 essais, usage unique. 6 chiffres, ou 5 pour un retrait.

const MINUTES = 10;
const MAX_ATTEMPTS = 5;

const TEXTS: Record<CodePurpose, { subject: string; heading: string; line: string }> = {
  VERIFY_EMAIL: { subject: "Confirmez votre adresse", heading: "Confirmez votre adresse e-mail", line: "Entrez ce code sur SaDo pour activer votre compte." },
  CHANGE_EMAIL: { subject: "Nouvelle adresse e-mail", heading: "Confirmez votre nouvelle adresse", line: "Entrez ce code sur SaDo pour utiliser cette adresse." },
  TWO_FACTOR: { subject: "Code de sécurité", heading: "Votre code de sécurité", line: "Entrez ce code sur SaDo pour confirmer que c'est bien vous." },
  WITHDRAWAL: { subject: "Confirmez votre retrait", heading: "Confirmez votre retrait", line: "Entrez ce code sur SaDo pour lancer le retrait." },
};
const digits = (purpose: CodePurpose) => (purpose === "WITHDRAWAL" ? 5 : 6);

// context : ce que le code autorise exactement (montant, numéro...). Changer un détail annule le code.
const hash = (userId: string, purpose: CodePurpose, code: string, context: string) => keyedHash("code", `${userId}:${purpose}:${code}${context && `:${context}`}`);

// Renvoie un message d'erreur, ou null si le code est parti.
export async function sendCode(userId: string, purpose: CodePurpose, email: string, context = "", detail?: string): Promise<string | null> {
  if (!emailConfigured()) return "L'envoi d'e-mails n'est pas encore activé sur SaDo.";
  if (!(await allow("code-send", `${userId}:${purpose}`, 10, 30 * 60))) return "Trop de codes demandés. Réessayez dans 30 minutes.";
  const code = String(randomInt(10 ** digits(purpose))).padStart(digits(purpose), "0");
  const data = { codeHash: hash(userId, purpose, code, context), email, attempts: 0, expiresAt: new Date(Date.now() + MINUTES * 60_000) };
  await prisma.authCode.upsert({ where: { userId_purpose: { userId, purpose } }, create: { userId, purpose, ...data }, update: data });
  const text = TEXTS[purpose];
  const sent = await sendEmail({
    to: email,
    subject: `${code} : ${text.subject} (SaDo)`,
    heading: text.heading,
    lines: [...(detail ? [detail] : []), text.line, `Code : ${code}`, `Il est valable ${MINUTES} minutes. Ne le donnez à personne : l'équipe SaDo ne vous le demandera jamais.`],
  });
  return sent ? null : "L'e-mail n'a pas pu être envoyé. Réessayez dans un instant.";
}

// Renvoie l'adresse confirmée, ou null si le code est faux, expiré ou déjà utilisé.
export async function checkCode(userId: string, purpose: CodePurpose, code: string, context = ""): Promise<string | null> {
  const where = { userId, purpose, expiresAt: { gt: new Date() } };
  // L'essai est compté avant la comparaison : impossible d'essayer plusieurs codes en parallèle.
  const counted = await prisma.authCode.updateMany({ where: { ...where, attempts: { lt: MAX_ATTEMPTS } }, data: { attempts: { increment: 1 } } });
  if (counted.count === 0) return null;
  const row = await prisma.authCode.findFirst({ where });
  if (!row || !safeEqual(row.codeHash, hash(userId, purpose, code, context))) return null;
  const used = await prisma.authCode.deleteMany({ where: { id: row.id, codeHash: row.codeHash } });
  return used.count === 1 ? row.email : null;
}
