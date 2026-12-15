import "server-only";
import { sha256 } from "./crypto";
import { prisma } from "./prisma";

// Compte une tentative et dit si elle est permise. Un seul ordre SQL : des
// requêtes simultanées ne peuvent pas passer ensemble sous la limite.
export async function allow(name: string, id: string, max: number, seconds: number) {
  const key = `${name}:${sha256(id).slice(0, 32)}`;
  const now = new Date();
  const resetAt = new Date(now.getTime() + seconds * 1000);
  const [row] = await prisma.$queryRaw<{ count: number }[]>`
    INSERT INTO "RateLimit" ("key", "count", "resetAt") VALUES (${key}, 1, ${resetAt})
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE WHEN "RateLimit"."resetAt" < ${now} THEN 1 ELSE "RateLimit"."count" + 1 END,
      "resetAt" = CASE WHEN "RateLimit"."resetAt" < ${now} THEN ${resetAt} ELSE "RateLimit"."resetAt" END
    RETURNING "count"`;
  return row!.count <= max;
}

export async function clearLimit(name: string, id: string) {
  await prisma.rateLimit.deleteMany({ where: { key: `${name}:${sha256(id).slice(0, 32)}` } });
}

export const TOO_MANY = "Trop de tentatives. Patientez quelques minutes, puis réessayez.";
