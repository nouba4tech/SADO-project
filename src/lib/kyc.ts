import "server-only";
import { KYC_GESTURES } from "./kyc-fields";
import { keyedHash } from "./crypto";
import { prisma } from "./prisma";

// Geste demandé : fixé par le serveur et différent à chaque envoi, pour qu'une
// vieille photo ne puisse pas servir de selfie.
export function gestureFor(userId: string, attempts: number) {
  const bytes = Buffer.from(keyedHash("kyc-gesture", `${userId}:${attempts}`), "base64url");
  return KYC_GESTURES[bytes[0] % KYC_GESTURES.length];
}

export const numberHash = (country: string, number: string) =>
  keyedHash("kyc-number", `${country.toUpperCase().trim()}:${number.toUpperCase().replace(/[^A-Z0-9]/g, "")}`);

export async function identityVerified(userId: string) {
  return (await prisma.kyc.count({ where: { userId, status: "APPROVED" } })) === 1;
}
