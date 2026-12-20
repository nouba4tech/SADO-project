// Heure du Tchad (UTC+1, sans heure d'été), quel que soit le fuseau du serveur.
export const TIME_ZONE = "Africa/Ndjamena";

const fcfa = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 });

export function formatFCFA(amount: number): string {
  return `${fcfa.format(amount)} FCFA`;
}

// Dans la devise de l'acheteur. Les deux francs CFA s'affichent de la même façon.
export function formatMoney(amount: number, currency: string): string {
  if (currency === "XAF" || currency === "XOF") return formatFCFA(amount);
  return `${fcfa.format(amount)} ${currency === "USD" ? "$" : currency}`;
}

export function formatNumber(value: number): string {
  return fcfa.format(value);
}

export function formatDate(date: Date): string {
  return new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric", timeZone: TIME_ZONE }).format(date);
}

export function formatDateTime(date: Date): string {
  return new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: TIME_ZONE }).format(date);
}

// "Académie Numérique !" -> "academie-numerique"
export function slugify(value: string): string {
  return value
    .normalize("NFD")
    .replace(/['\u2019]/g, "") // apostrophes
    .replace(/[\u0300-\u036f]/g, "") // accents
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join("");
}
