import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { operatorCode } from "./payments";

// Client de l'API Monerails (https://docs.monerails.com). C'est le seul fichier
// propre au prestataire : pour en changer, il suffit de réécrire ces fonctions.

// Devises envoyées en centièmes. Partout ailleurs dans SaDo, les montants sont en unités entières.
const CENTS = ["CDF", "GMD", "TZS"];
const minor = (currency: string) => (CENTS.includes(currency) ? 100 : 1);
const whole = <T extends Collection | Payout>(c: T): T => ({ ...c, amount: c.amount / minor(c.currency), fee: c.fee === null ? null : c.fee / minor(c.currency) });

export type Collection = {
  id: string;
  livemode: boolean;
  status: "pending" | "requires_otp" | "processing" | "succeeded" | "failed" | "expired";
  amount: number;
  currency: string;
  fee: number | null;
  client_reference: string | null;
  next_action: { type: string; message?: string; ussd_code?: string | null; url?: string | null } | null;
  failure_message: string | null;
};

export type Payout = {
  id: string;
  livemode: boolean;
  status: "pending" | "processing" | "succeeded" | "failed";
  amount: number;
  currency: string;
  fee: number | null;
  client_reference: string | null;
  failure_message: string | null;
};

// status 0 : pas de réponse (réseau, délai dépassé). On ne sait alors pas si la
// demande est passée : il faut la rejouer avec la même clé, jamais en créer une autre.
export class GatewayError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
  // Refus certain : rien n'a été créé chez le prestataire.
  get refused() {
    return [400, 401, 402, 403, 404].includes(this.status);
  }
}

async function call<T>(method: "GET" | "POST", path: string, body?: unknown, idempotencyKey?: string): Promise<T> {
  const base = process.env.MONERAILS_API_URL ?? "https://api.monerails.com";
  let response: Response;
  let data: unknown;
  try {
    response = await fetch(`${base}/v1${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${process.env.MONERAILS_API_KEY}`,
        "Accept-Language": "fr",
        ...(body ? { "Content-Type": "application/json" } : {}),
        ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(20_000),
      cache: "no-store",
    });
    data = await response.json();
  } catch (error) {
    throw new GatewayError(0, "network", error instanceof Error ? error.message : "Réseau indisponible");
  }
  if (!response.ok) {
    const error = (data as { error?: { code?: string; message?: string } } | null)?.error;
    throw new GatewayError(response.status, error?.code ?? "unknown", error?.message ?? `Erreur ${response.status}`);
  }
  return data as T;
}

export const createCollection = async (input: { reference: string; amount: number; currency: string; country: string; provider: string; phone: string; customer: string; description: string }) =>
  whole(await call<Collection>(
    "POST",
    "/collections",
    {
      amount: input.amount * minor(input.currency),
      currency: input.currency,
      country: input.country,
      phone: input.phone,
      operator: operatorCode(input.provider),
      customer: { name: input.customer.slice(0, 80) },
      description: input.description.slice(0, 500),
      client_reference: input.reference,
    },
    input.reference,
  ));

export const getCollection = async (id: string) => whole(await call<Collection>("GET", `/collections/${encodeURIComponent(id)}`));

export const authorizeCollection = async (id: string, otp: string) => whole(await call<Collection>("POST", `/collections/${encodeURIComponent(id)}/authorize`, { otp }));

export async function findCollection(reference: string) {
  const list = await call<{ data: Collection[] }>("GET", `/collections?client_reference=${encodeURIComponent(reference)}`);
  const found = list.data.find((c) => c.client_reference === reference);
  return found ? whole(found) : null;
}

export const createPayout = async (input: { reference: string; amount: number; currency: string; country: string; provider: string; phone: string; name: string; description?: string }) =>
  whole(await call<Payout>(
    "POST",
    "/payouts",
    {
      amount: input.amount * minor(input.currency),
      currency: input.currency,
      recipient: { type: "mobile_money", name: input.name.slice(0, 80), phone: input.phone, operator: operatorCode(input.provider), country: input.country },
      description: input.description ?? "Retrait SaDo",
      client_reference: input.reference,
    },
    input.reference,
  ));

export const getPayout = async (id: string) => whole(await call<Payout>("GET", `/payouts/${encodeURIComponent(id)}`));

export async function findPayout(reference: string) {
  const list = await call<{ data: Payout[] }>("GET", `/payouts?client_reference=${encodeURIComponent(reference)}`);
  const found = list.data.find((p) => p.client_reference === reference);
  return found ? whole(found) : null;
}

// Argent disponible chez le prestataire, par devise, en unités entières.
export async function getBalances(): Promise<Record<string, number>> {
  const balance = await call<{ available: { currency: string; amount: number }[] }>("GET", "/balance");
  return Object.fromEntries(balance.available.map((b) => [b.currency, b.amount / minor(b.currency)]));
}

export const createWebhookEndpoint = (url: string) =>
  call<{ id: string; secret: string }>("POST", "/webhook_endpoints", { url, events: ["collection.*", "payout.*"] });

// En-tête "t=<secondes>,v1=<hex>" : HMAC-SHA256 de "<t>.<corps brut>", 5 minutes de tolérance.
export function validSignature(header: string | null, rawBody: string, secret: string) {
  const parts = (header ?? "").split(",").map((p) => p.trim().split("="));
  const timestamp = parts.find(([k]) => k === "t")?.[1];
  if (!timestamp || !/^\d+$/.test(timestamp) || Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) return false;
  const expected = Buffer.from(createHmac("sha256", secret).update(`${timestamp}.${rawBody}`).digest("hex"));
  return parts.some(([k, v]) => {
    const given = Buffer.from(v ?? "");
    return k === "v1" && given.length === expected.length && timingSafeEqual(given, expected);
  });
}
