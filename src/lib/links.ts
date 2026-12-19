export function whatsappLink(number: string, text?: string) {
  return `https://wa.me/${number.replace(/[^0-9]/g, "")}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}

// Les liens saisis par les vendeurs ne sont affichés que s'ils sont en http(s).
export function safeHttpUrl(value: string | null | undefined) {
  return value && /^https?:\/\//i.test(value) ? value : null;
}

// Page à ouvrir après une connexion : uniquement un chemin de SaDo, jamais un autre
// site (y compris les formes piégées comme "/\\exemple.com").
export function safeNext(value: unknown): string | null {
  if (typeof value !== "string" || !value.startsWith("/")) return null;
  const base = "http://sado.invalid";
  try {
    const url = new URL(value, base);
    const path = url.pathname + url.search;
    return url.origin === base && !path.startsWith("//") ? path : null;
  } catch {
    return null;
  }
}
