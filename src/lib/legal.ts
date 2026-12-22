import "server-only";
import { LEGAL_FIELDS, type LegalInfo } from "./legal-fields";
import { prisma } from "./prisma";

export { LEGAL_FIELDS, type LegalInfo };

const KEY = "legal_info";

export async function getLegalInfo(): Promise<LegalInfo> {
  const setting = await prisma.platformSetting.findUnique({ where: { key: KEY } });
  let saved: Record<string, unknown> = {};
  try {
    saved = JSON.parse(setting?.value ?? "{}");
  } catch {}
  const info = Object.fromEntries(LEGAL_FIELDS.map((f) => [f.id, String(saved[f.id] ?? "")])) as LegalInfo;
  // Adresse de contact par défaut (Vercel), tant qu'aucune n'est saisie dans /admin.
  if (!info.email) info.email = process.env.CONTACT_EMAIL?.trim() ?? "";
  return info;
}

export async function saveLegalInfo(info: LegalInfo) {
  const value = JSON.stringify(info);
  await prisma.platformSetting.upsert({ where: { key: KEY }, create: { key: KEY, value }, update: { value } });
}
