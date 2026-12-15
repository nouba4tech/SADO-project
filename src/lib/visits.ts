// Origine des visites (statistiques).

export const VISITOR_COOKIE = "sado_visitor";
export const SOURCE_COOKIE = "sado_source";

const KNOWN: [RegExp, string][] = [
  [/(^|\.)(facebook\.com|fb\.com|fb\.me)$/, "facebook"],
  [/(^|\.)instagram\.com$/, "instagram"],
  [/(^|\.)tiktok\.com$/, "tiktok"],
  [/(^|\.)(whatsapp\.com|wa\.me)$/, "whatsapp"],
  [/(^|\.)(youtube\.com|youtu\.be)$/, "youtube"],
  [/(^|\.)(linkedin\.com|lnkd\.in)$/, "linkedin"],
  [/(^|\.)(twitter\.com|x\.com|t\.co)$/, "x"],
  [/(^|\.)google\./, "google"],
  [/(^|\.)bing\.com$/, "bing"],
];

// Source indiquée dans le lien (?src=...), sinon site d'où vient le visiteur.
// null = visite directe ou navigation interne.
export function visitSource(tag: string, referrer: string, ownHost: string): string | null {
  const clean = tag.trim().toLowerCase().replace(/[^a-z0-9_.-]/g, "").slice(0, 60);
  if (clean) return clean;
  try {
    const url = new URL(referrer);
    if (url.host === ownHost || !/^https?:$/.test(url.protocol)) return null;
    return KNOWN.find(([pattern]) => pattern.test(url.hostname))?.[1] ?? url.hostname.replace(/^www\./, "").slice(0, 60);
  } catch {
    return null;
  }
}

// Pays détecté par Vercel à partir de l'adresse IP.
export function countryFrom(headers: { get(name: string): string | null }) {
  const code = headers.get("x-vercel-ip-country");
  return code && /^[A-Z]{2}$/.test(code) ? code : null;
}

export function countryName(code: string | null) {
  if (!code) return "Inconnu";
  try {
    return new Intl.DisplayNames(["fr"], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
}
