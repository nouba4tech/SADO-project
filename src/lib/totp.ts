import { createHmac, randomBytes } from "node:crypto";

// Codes des applications d'authentification (RFC 6238 : SHA-1, 6 chiffres, 30 secondes).

const BASE32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function newTotpSecret() {
  return Array.from(randomBytes(32), (b) => BASE32[b % 32]).join("");
}

function base32Decode(value: string) {
  let bits = "";
  for (const char of value) bits += BASE32.indexOf(char).toString(2).padStart(5, "0");
  return Buffer.from((bits.match(/.{8}/g) ?? []).map((byte) => parseInt(byte, 2)));
}

export function totpCode(secret: string, step: number) {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const digest = createHmac("sha1", base32Decode(secret)).update(counter).digest();
  const offset = digest[19]! & 15;
  return String((digest.readUInt32BE(offset) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}

// Renvoie la tranche de 30 s du code, avec une tolérance d'une tranche pour les horloges décalées.
export function totpStep(secret: string, code: string, now = Date.now()) {
  const current = Math.floor(now / 30_000);
  return [current, current - 1, current + 1].find((step) => totpCode(secret, step) === code) ?? null;
}

export function totpUri(secret: string, account: string) {
  return `otpauth://totp/${encodeURIComponent(`SADO:${account}`)}?secret=${secret}&issuer=SADO`;
}
