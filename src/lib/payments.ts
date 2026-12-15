// Moyens de paiement proposés à l'acheteur.
// Tant que l'agrégateur réel (phase 6) n'est pas branché, SADO fonctionne en
// mode "simulation" : aucun argent ne circule, le paiement est validé à la main.

export const PAYMENT_METHODS = [
  { id: "AIRTEL_MONEY", label: "Airtel Money", hint: "Paiement depuis votre compte Airtel Money" },
  { id: "MOOV_MONEY", label: "Moov Money", hint: "Paiement depuis votre compte Moov Money" },
  { id: "CARD", label: "Carte bancaire", hint: "Visa ou Mastercard" },
] as const;

export type PaymentMethodId = (typeof PAYMENT_METHODS)[number]["id"];

export function paymentMethodLabel(id: string | null | undefined) {
  return PAYMENT_METHODS.find((m) => m.id === id)?.label ?? id ?? "—";
}

// PAYMENT_MODE=live : les vrais paiements sont activés. La simulation est alors
// coupée et l'argent fictif des tests ne compte plus (soldes, statistiques, retraits).
// À n'activer qu'une fois l'agrégateur branché.
export function paymentsAreLive() {
  return process.env.PAYMENT_MODE === "live";
}

// Filtre Prisma à ajouter à toute somme ou statistique de vente.
export function countedSales(): { test?: boolean } {
  return paymentsAreLive() ? { test: false } : {};
}

// En simulation, seul le vendeur peut valider un paiement fictif sur sa propre
// boutique, pour éviter que n'importe qui récupère les fichiers gratuitement.
// PAYMENT_SIMULATION_PUBLIC=true l'ouvre à tous (démonstrations).
export function canSimulatePayment(isStoreTeam: boolean) {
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
