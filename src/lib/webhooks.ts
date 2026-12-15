import "server-only";
import { createHmac } from "node:crypto";
import { lookup } from "node:dns";
import http from "node:http";
import https from "node:https";
import { BlockList, isIP, type LookupFunction } from "node:net";
import { prisma } from "./prisma";
import type { WebhookEvent } from "./webhook-events";

// Envoi des webhooks des vendeurs. L'adresse est choisie par le vendeur : on
// refuse donc tout ce qui pointe vers un réseau interne, au moment même de la
// connexion (un nom de domaine peut changer d'adresse après vérification).

const blocked = new BlockList();
for (const [net, prefix] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12],
  ["192.0.0.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["224.0.0.0", 4], ["240.0.0.0", 4],
] as const) blocked.addSubnet(net, prefix, "ipv4");

// En IPv6, seules les adresses publiques (2000::/3) passent, hors tunnels vers l'IPv4.
const publicV6 = new BlockList();
publicV6.addSubnet("2000::", 3, "ipv6");
const tunnelV6 = new BlockList();
tunnelV6.addSubnet("2002::", 16, "ipv6");
tunnelV6.addSubnet("2001::", 32, "ipv6");

export function isPublicAddress(address: string) {
  const family = isIP(address);
  if (family === 4) return !blocked.check(address, "ipv4");
  return family === 6 && publicV6.check(address, "ipv6") && !tunnelV6.check(address, "ipv6");
}

const isDev = () => process.env.NODE_ENV !== "production";

const guardedLookup: LookupFunction = (hostname, options, callback) => {
  lookup(hostname, { ...options, all: true }, (error, addresses) => {
    if (error) return callback(error, "");
    const usable = isDev() ? addresses : addresses.filter((a) => isPublicAddress(a.address));
    if (usable.length === 0) return callback(new Error("Adresse interne refusée") as NodeJS.ErrnoException, "");
    if (options.all) return callback(null, usable);
    callback(null, usable[0]!.address, usable[0]!.family);
  });
};

export function webhookUrlProblem(value: string): string | null {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return "Adresse invalide (exemple : https://exemple.com/webhook).";
  }
  if (url.protocol !== "https:" && !(isDev() && url.protocol === "http:")) return "L'adresse doit commencer par https://.";
  if (url.username || url.password) return "L'adresse ne doit pas contenir d'identifiants.";
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (!isDev() && isIP(host) && !isPublicAddress(host)) return "Cette adresse n'est pas accessible depuis Internet.";
  return null;
}

function post(url: string, body: string, headers: Record<string, string>) {
  return new Promise<number>((resolve, reject) => {
    const client = url.startsWith("https:") ? https : http;
    // Les redirections ne sont pas suivies (comportement natif de node:http).
    const request = client.request(
      url,
      { method: "POST", lookup: guardedLookup, signal: AbortSignal.timeout(8000), headers: { ...headers, "Content-Length": Buffer.byteLength(body) } },
      (response) => {
        response.destroy();
        resolve(response.statusCode ?? 0);
      },
    );
    request.on("error", reject);
    request.end(body);
  });
}

type Target = { id: string; url: string; secret: string };

export async function deliverWebhook(webhook: Target, event: WebhookEvent | "test", data: unknown) {
  const body = JSON.stringify({ event, createdAt: new Date().toISOString(), data });
  const signature = createHmac("sha256", webhook.secret).update(body).digest("hex");
  let lastStatus: number | null = null;
  let lastError: string | null = null;
  try {
    if (webhookUrlProblem(webhook.url)) throw new Error("Adresse refusée");
    lastStatus = await post(webhook.url, body, {
      "Content-Type": "application/json",
      "User-Agent": "SADO-Webhooks/1.0",
      "X-Sado-Event": event,
      "X-Sado-Signature": `sha256=${signature}`,
    });
  } catch (error) {
    lastError = (error instanceof Error ? error.message || error.name : "Erreur réseau").slice(0, 200);
  }
  await prisma.webhook.updateMany({ where: { id: webhook.id }, data: { lastStatus, lastError, lastSentAt: new Date() } });
  return { ok: lastStatus !== null && lastStatus >= 200 && lastStatus < 300, status: lastStatus, error: lastError };
}

export async function dispatchWebhooks(storeId: string, event: WebhookEvent, productIds: string[], data: unknown) {
  const webhooks = await prisma.webhook.findMany({
    where: { storeId, event, active: true, OR: [{ productId: null }, { productId: { in: productIds } }] },
    select: { id: true, url: true, secret: true },
  });
  await Promise.all(webhooks.map((w) => deliverWebhook(w, event, data)));
}
