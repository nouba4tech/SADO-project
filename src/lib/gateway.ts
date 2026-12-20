import "server-only";
import type { Payment } from "@prisma/client";
import { after } from "next/server";
import { appUrl } from "./app-url";
import { GatewayError, authorizeCollection, chadPhone, createCollection, createWebhookEndpoint, findCollection, getCollection, type Collection } from "./monerails";
import { payMerchant } from "./merchant";
import { completeOrder, failOrder } from "./orders";
import { collectionFee, paymentMode } from "./payments";
import { prisma } from "./prisma";
import { retryWithdrawals } from "./withdrawals";

// Encaissement Mobile Money. Règle d'or : une commande n'est validée que sur un
// statut relu directement chez le prestataire, jamais sur ce que dit un navigateur
// ou le contenu d'un webhook.

const MINUTE = 60_000;

const MESSAGES: Record<string, string> = {
  phone_invalid: "Ce numéro n'est pas valide.",
  operator_phone_mismatch: "Ce numéro n'appartient pas à l'opérateur choisi.",
  test_phone_required: "Mode test : utilisez le numéro 235 00 00 00 01.",
  amount_too_small: "Le montant est trop petit pour cet opérateur.",
  amount_too_large: "Le montant dépasse le maximum autorisé par l'opérateur.",
  provider_declined: "L'opérateur a refusé le paiement. Vérifiez votre solde, puis réessayez.",
  operator_unsupported: "Cet opérateur est momentanément indisponible. Essayez l'autre.",
};
const DEFAULT_ERROR = "Le paiement n'a pas pu être lancé. Réessayez dans un instant.";

export async function startPayment(orderId: string, input: { provider: string; phone: string }): Promise<{ error?: string }> {
  const mode = paymentMode();
  if (mode === "simulation") return {};
  const phone = chadPhone(input.phone);
  if (!phone) return { error: "Indiquez un numéro Mobile Money tchadien (8 chiffres)." };

  const created = await prisma.$transaction(async (tx) => {
    // Verrou sur la commande : un double clic ne lance pas deux paiements.
    await tx.$queryRaw`SELECT "id" FROM "Order" WHERE "id" = ${orderId} FOR UPDATE`;
    const order = await tx.order.findUnique({ where: { id: orderId }, select: { status: true, total: true } });
    if (!order || order.status === "COMPLETED" || order.total <= 0) return { error: "Cette commande n'attend pas de paiement." };

    const now = Date.now();
    const [running, recentOrder, recentPhone] = await Promise.all([
      tx.payment.count({ where: { orderId, status: "PENDING", createdAt: { gt: new Date(now - 2 * MINUTE) } } }),
      tx.payment.count({ where: { orderId, createdAt: { gt: new Date(now - 60 * MINUTE) } } }),
      tx.payment.count({ where: { phone, createdAt: { gt: new Date(now - 15 * MINUTE) } } }),
    ]);
    if (running > 0) return { error: "Un paiement est déjà en cours : regardez votre téléphone." };
    // Empêche de bombarder un numéro de demandes de paiement.
    if (recentOrder >= 6 || recentPhone >= 6) return { error: "Trop d'essais. Patientez quelques minutes avant de recommencer." };

    const payment = await tx.payment.create({ data: { orderId, amount: order.total + collectionFee(order.total, input.provider), provider: input.provider, phone, test: mode === "sandbox" } });
    await tx.order.update({ where: { id: orderId }, data: { status: "AWAITING_PAYMENT", paymentProvider: input.provider } });
    return { payment };
  });
  if (created.error || !created.payment) return { error: created.error };

  after(ensureWebhook);
  return submit(created.payment);
}

async function submit(payment: Payment): Promise<{ error?: string }> {
  const order = await prisma.order.findUniqueOrThrow({
    where: { id: payment.orderId },
    select: { reference: true, customer: { select: { firstName: true, lastName: true } }, store: { select: { name: true } } },
  });
  try {
    const collection = await createCollection({
      reference: payment.id,
      amount: payment.amount,
      provider: payment.provider,
      phone: payment.phone,
      customer: `${order.customer.firstName} ${order.customer.lastName}`,
      description: `${order.reference} - ${order.store.name}`,
    });
    await applyCollection(payment, collection);
    return {};
  } catch (error) {
    if (!(error instanceof GatewayError)) throw error;
    console.error("Encaissement", payment.id, error.status, error.code, error.message);
    // Réponse incertaine : le paiement reste en cours, syncPayment tranchera.
    if (!error.refused) return {};
    const message = MESSAGES[error.code] ?? DEFAULT_ERROR;
    await closeFailed(payment, message);
    return { error: message };
  }
}

async function closeFailed(payment: Payment, message: string) {
  const updated = await prisma.payment.updateMany({ where: { id: payment.id, status: "PENDING" }, data: { status: "FAILED", error: message, actionType: null } });
  if (updated.count === 0) return;
  const others = await prisma.payment.count({ where: { orderId: payment.orderId, status: "PENDING" } });
  if (others === 0) await failOrder(payment.orderId);
}

async function applyCollection(payment: Payment, collection: Collection) {
  // Ce que renvoie le prestataire doit correspondre exactement à ce qu'on a demandé.
  if (
    collection.client_reference !== payment.id ||
    collection.amount !== payment.amount ||
    collection.currency !== "XAF" ||
    collection.livemode === payment.test ||
    (payment.externalId && payment.externalId !== collection.id)
  ) {
    throw new Error(`Réponse incohérente du prestataire pour le paiement ${payment.id}`);
  }

  if (collection.status === "succeeded") {
    // La commande d'abord : si l'écriture suivante échoue, une relecture refera les deux sans double crédit.
    const completed = await completeOrder(payment.orderId, collection.id, { test: payment.test, paid: payment.amount });
    await prisma.payment.update({
      where: { id: payment.id },
      data: { status: "SUCCEEDED", externalId: collection.id, fee: collection.fee, actionType: null, error: null },
    });
    // L'argent vient d'arriver : la part de SaDo part tout de suite, puis les retraits qui attendaient des fonds.
    if (completed) {
      after(async () => {
        await payMerchant().catch((error) => console.error("Versement de la commission", error instanceof Error ? error.name : "erreur"));
        await retryWithdrawals();
      });
    }
    return;
  }
  if (collection.status === "failed" || collection.status === "expired") {
    await prisma.payment.update({ where: { id: payment.id }, data: { externalId: collection.id } });
    await closeFailed(payment, collection.status === "expired" ? "Le délai pour valider est dépassé." : "Le paiement n'a pas abouti. Vérifiez votre solde, puis réessayez.");
    return;
  }
  const action = collection.next_action;
  await prisma.payment.updateMany({
    where: { id: payment.id, status: "PENDING" },
    data: {
      externalId: collection.id,
      actionType: collection.status === "requires_otp" ? "otp" : collection.status === "processing" ? null : (action?.type ?? null),
      actionUssd: action?.ussd_code ?? null,
      actionUrl: action?.url && /^https:\/\//.test(action.url) ? action.url : null,
    },
  });
}

// Relit un paiement chez le prestataire, au plus une fois toutes les 3 secondes.
export async function syncPayment(id: string) {
  const payment = await prisma.payment.findUnique({ where: { id } });
  if (!payment || payment.status === "SUCCEEDED") return;
  if (paymentMode() !== (payment.test ? "sandbox" : "live")) return;
  const claimed = await prisma.payment.updateMany({ where: { id, updatedAt: { lt: new Date(Date.now() - 3000) } }, data: { updatedAt: new Date() } });
  if (claimed.count === 0) return;

  try {
    if (payment.externalId) return await applyCollection(payment, await getCollection(payment.externalId));
    const found = await findCollection(payment.id);
    if (found) return await applyCollection(payment, found);
    if (payment.status !== "PENDING") return;
    // Jamais reçu : on rejoue avec la même clé, sauf si le client est parti depuis longtemps.
    if (Date.now() - payment.createdAt.getTime() < 5 * MINUTE) await submit(payment);
    else await closeFailed(payment, DEFAULT_ERROR);
  } catch (error) {
    console.error("Suivi du paiement", id, error);
    if (!(error instanceof GatewayError)) throw error;
  }
}

export async function submitOtp(paymentId: string, otp: string): Promise<{ error?: string }> {
  const payment = await prisma.payment.findUnique({ where: { id: paymentId } });
  if (!payment?.externalId || payment.status !== "PENDING") return { error: "Ce paiement n'attend pas de code." };
  try {
    await applyCollection(payment, await authorizeCollection(payment.externalId, otp));
    return {};
  } catch (error) {
    if (!(error instanceof GatewayError)) throw error;
    return { error: error.code === "otp_invalid" ? "Code incorrect ou expiré." : DEFAULT_ERROR };
  }
}

// ---------- Webhook ----------

const webhookKey = () => `monerails_webhook_${paymentMode()}`;

export async function webhookSecret() {
  const setting = await prisma.platformSetting.findUnique({ where: { key: webhookKey() } });
  return setting ? ((JSON.parse(setting.value) as { secret?: string }).secret ?? null) : null;
}

// Enregistre notre adresse de notification chez le prestataire, sans intervention.
export async function ensureWebhook() {
  if (paymentMode() === "simulation") return;
  const url = `${appUrl()}/api/payments/monerails`;
  if (!url.startsWith("https://")) return;
  const key = webhookKey();
  const current = await prisma.platformSetting.findUnique({ where: { key } });
  const saved = current ? (JSON.parse(current.value) as { url: string; secret?: string; at: number }) : null;
  if (saved?.url === url && (saved.secret || Date.now() - saved.at < 10 * MINUTE)) return;

  // Réservation avant l'appel : deux visiteurs simultanés n'en créent pas deux.
  const claim = JSON.stringify({ url, at: Date.now() });
  if (current) {
    const updated = await prisma.platformSetting.updateMany({ where: { key, value: current.value }, data: { value: claim } });
    if (updated.count === 0) return;
  } else {
    const inserted = await prisma.platformSetting.createMany({ data: { key, value: claim }, skipDuplicates: true });
    if (inserted.count === 0) return;
  }
  try {
    const { secret } = await createWebhookEndpoint(url);
    await prisma.platformSetting.update({ where: { key }, data: { value: JSON.stringify({ url, secret, at: Date.now() }) } });
  } catch (error) {
    console.error("Webhook Monerails non enregistré, nouvel essai plus tard", error); // la réservation expire seule
  }
}
