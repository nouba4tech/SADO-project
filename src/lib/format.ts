const fcfa = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 });

export function formatFCFA(amount: number): string {
  return `${fcfa.format(amount)} FCFA`;
}

export function formatNumber(value: number): string {
  return fcfa.format(value);
}

export function formatDate(date: Date): string {
  return new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric" }).format(date);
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
