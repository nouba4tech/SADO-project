import "server-only";
import { createCipheriv, createDecipheriv, createHash, createHmac, hkdfSync, randomBytes, timingSafeEqual } from "node:crypto";

// Outils cryptographiques, tous dérivés de AUTH_SECRET.

function secret() {
  const value = process.env.AUTH_SECRET;
  if (!value || value.length < 32) throw new Error("AUTH_SECRET manquant ou trop court (32 caractères minimum).");
  return value;
}

export const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

// Empreinte avec clé : un code court ne peut pas être retrouvé à partir de la base seule.
export const keyedHash = (scope: string, value: string) => createHmac("sha256", secret()).update(`${scope}:${value}`).digest("base64url");

export function safeEqual(a: string, b: string) {
  const [x, y] = [Buffer.from(a), Buffer.from(b)];
  return x.length === y.length && timingSafeEqual(x, y);
}

const deriveKey = (scope: string) => Buffer.from(hkdfSync("sha256", secret(), "", scope, 32));
const encryptionKey = () => deriveKey("sado-totp-v1");

export function encrypt(plain: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), data]).toString("base64url");
}

// null si la valeur est altérée ou si AUTH_SECRET a changé.
export function decrypt(value: string) {
  try {
    const raw = Buffer.from(value, "base64url");
    const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), raw.subarray(0, 12));
    decipher.setAuthTag(raw.subarray(12, 28));
    return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}

// Fichiers sensibles (pièces d'identité) : même méthode, avec une clé distincte.
export function encryptBytes(plain: Uint8Array) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", deriveKey("sado-kyc-v1"), iv);
  const data = Buffer.concat([cipher.update(plain), cipher.final()]);
  return new Uint8Array(Buffer.concat([iv, cipher.getAuthTag(), data]));
}

export function decryptBytes(value: Uint8Array) {
  try {
    const raw = Buffer.from(value);
    const decipher = createDecipheriv("aes-256-gcm", deriveKey("sado-kyc-v1"), raw.subarray(0, 12));
    decipher.setAuthTag(raw.subarray(12, 28));
    return new Uint8Array(Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]));
  } catch {
    return null;
  }
}
