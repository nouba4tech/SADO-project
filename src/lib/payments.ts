// Moyens de paiement proposés à l'acheteur.
// Le mode dépend uniquement de la clé MONERAILS_API_KEY :
// - absente : simulation, aucun argent ne circule ;
// - mr_test_... : bac à sable du prestataire, parcours réel avec de l'argent fictif ;
// - mr_live_... : vrais paiements.

export const PAYMENT_METHODS = [
  { id: "AIRTEL_MONEY", label: "Airtel Money", hint: "Paiement depuis votre compte Airtel Money" },
  { id: "MOOV_MONEY", label: "Moov Money", hint: "Paiement depuis votre compte Moov Money" },
] as const;

export type PaymentMethodId = (typeof PAYMENT_METHODS)[number]["id"];

export function paymentMethodLabel(id: string | null | undefined) {
  return PAYMENT_METHODS.find((m) => m.id === id)?.label ?? (id === "CARD" ? "Carte bancaire" : id) ?? "—";
}

export function paymentMode(): "simulation" | "sandbox" | "live" {
  const key = process.env.MONERAILS_API_KEY ?? "";
  return key.startsWith("mr_live_") ? "live" : key.startsWith("mr_test_") ? "sandbox" : "simulation";
}

// Vrais paiements actifs : l'argent fictif des tests ne compte plus (soldes,
// statistiques, retraits).
export function paymentsAreLive() {
  return paymentMode() === "live";
}

// Filtre Prisma à ajouter à toute somme ou statistique de vente.
export function countedSales(): { test?: boolean } {
  return paymentsAreLive() ? { test: false } : {};
}

// Hors paiements réels, seule l'équipe de la boutique peut payer avec de l'argent
// fictif, pour éviter que n'importe qui récupère les fichiers gratuitement.
// PAYMENT_SIMULATION_PUBLIC=true l'ouvre à tous (démonstrations).
export function canPayWithTestMoney(isStoreTeam: boolean) {
  if (paymentsAreLive()) return false;
  return isStoreTeam || process.env.PAYMENT_SIMULATION_PUBLIC === "true";
}

// Comptes de retrait des vendeurs.
export const PAYOUT_PROVIDERS = [
  { id: "AIRTEL_MONEY", label: "Airtel Money" },
  { id: "MOOV_MONEY", label: "Moov Money" },
] as const;

export function payoutLabel(id: string) {
  return PAYOUT_PROVIDERS.find((p) => p.id === id)?.label ?? id;
}
