import "server-only";
import { createHmac } from "node:crypto";
import { safeEqual } from "./crypto";
import { GatewayError } from "./monerails";

// Carte bancaire par Moneroo (https://docs.moneroo.io) : l'acheteur saisit sa carte sur
// leur page sécurisée, jamais chez nous.

export type CardPayment = {
  id: string;
  status: string; // initiated, pending, success, failed, cancelled
  amount: number;
  currency: { code: string } | string;
  environment: string;
  metadata: Record<string, string> | null;
};

async function call<T>(method: "GET" | "POST", path: string, body?: unknown): Promise<T> {
  let response: Response;
  let data: { message?: string; data?: T };
  try {
    response = await fetch(`${process.env.MONEROO_API_URL ?? "https://api.moneroo.io"}/v1${path}`, {
      method,
      headers: { Authorization: `Bearer ${process.env.MONEROO_SECRET_KEY}`, Accept: "application/json", "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(20_000),
      cache: "no-store",
    });
    data = await response.json();
  } catch (error) {
    throw new GatewayError(0, "network", error instanceof Error ? error.message : "Réseau indisponible");
  }
  if (!response.ok || !data.data) throw new GatewayError(response.status, "card", data.message ?? `Erreur ${response.status}`);
  return data.data;
}

export const createCardPayment = (input: {
  reference: string;
  amount: number;
  currency: string;
  description: string;
  returnUrl: string;
  customer: { email: string; firstName: string; lastName: string };
}) =>
  call<{ id: string; checkout_url: string }>("POST", "/payments/initialize", {
    amount: input.amount,
    currency: input.currency,
    description: input.description.slice(0, 200),
    return_url: input.returnUrl,
    customer: { email: input.customer.email, first_name: input.customer.firstName, last_name: input.customer.lastName },
    metadata: { payment_id: input.reference },
    methods: [`card_${input.currency.toLowerCase()}`],
  });

export const getCardPayment = (id: string) => call<CardPayment>("GET", `/payments/${encodeURIComponent(id)}/verify`);

export function validCardSignature(header: string | null, rawBody: string) {
  const secret = process.env.MONEROO_WEBHOOK_SECRET;
  return Boolean(secret && header) && safeEqual(header!, createHmac("sha256", secret!).update(rawBody).digest("hex"));
}
