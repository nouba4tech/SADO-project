export const WEBHOOK_EVENTS = [
  { id: "sale.completed", label: "Vente réussie" },
  { id: "payment.failed", label: "Paiement échoué" },
  { id: "cart.abandoned", label: "Panier abandonné" },
] as const;

export type WebhookEvent = (typeof WEBHOOK_EVENTS)[number]["id"];

export function webhookEventLabel(id: string) {
  return WEBHOOK_EVENTS.find((e) => e.id === id)?.label ?? id;
}
