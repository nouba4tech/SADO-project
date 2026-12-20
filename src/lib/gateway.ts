import "server-only";
import type { Payment } from "@prisma/client";
import { after } from "next/server";
import { appUrl } from "./app-url";
import { GatewayError, authorizeCollection, createCollection, createWebhookEndpoint, findCollection, getCollection, type Collection } from "./monerails";
import { getRates } from "./fx";
import { payMerchant } from "./merchant";
import { createCardPayment, getCardPayment, type CardPayment } from "./moneroo";
import { completeOrder, failOrder } from "./orders";
import { CARD, cardEnabled, methodsFor, mobilePhone, paymentMode, quote } from "./payments";
import { prisma } from "./prisma";
import { retryWithdrawals } from "./withdrawals";

// Encaissement : Mobile Money par Monerails, carte bancaire par Moneroo. Règle d'or : une commande n'est validée que sur un
// statut relu directement chez le prestataire, jamais sur ce que dit un navigateur
// ou le contenu d'un webhook.

const MINUTE = 60_000;

const MESSAGES: Record<string, string> = {
  phone_invalid: "Ce numéro n'est pas valide.",
  operator_phone_mismatch: "Ce numéro n'appartient pas à l'opérateur choisi.",
  test_phone_required: "Mode test : utilisez le numéro de test du pays (Tchad : 235 00 00 00 01).",
  amount_too_small: "Le montant est trop petit pour cet opérateur.",
  amount_too_large: "Le montant dépasse le maximum autorisé par l'opérateur.",
  provider_declined: "L'opérateur a refusé le paiement. Vérifiez votre solde, puis réessayez.",
  card: "Le paiement par carte n'est pas disponible pour le moment. Réessayez plus tard.",
  country_unsupported: "Le paiement depuis ce pays est momentanément indisponible.",
  currency_unsupported: "Le paiement depuis ce pays est momentanément indisponible.",
  operator_unsupported: "Cet opérateur est momentanément indisponible. Essayez l'autre.",
};
const DEFAULT_ERROR = "Le paiement n'a pas pu être lancé. Réessayez dans un instant.";

export async function startPayment(orderId: string, input: { provider: string; phone: string; country: string }): Promise<{ error?: string; url?: string }> {
  const mode = paymentMode();
  if (mode === "simulation") return {};
  const { provider, country } = input;
  const card = provider === CARD;
  const rates = await getRates();
  if (!methodsFor(country, rates, cardEnabled()).some((m) => m.id === provider)) return { error: "Ce moyen de paiement n'est pas disponible dans votre pays." };
  const phone = card ? input.phone : mobilePhone(country, input.phone);
  if (phone === null) return { error: "Ce numéro ne correspond pas au pays choisi." };

  const created = await prisma.$transaction(async (tx) => {
    // Verrou sur la commande : un double clic ne lance pas deux paiements.
    await tx.$queryRaw`SELECT "id" FROM "Order" WHERE "id" = ${orderId} FOR UPDATE`;
    const order = await tx.order.findUnique({ where: { id: orderId }, select: { status: true, total: true } });
    if (!order || order.status === "COMPLETED" || order.total <= 0) return { error: "Cette commande n'attend pas de paiement." };

    const now = Date.now();
    const [running, recentOrder, recentPhone] = await Promise.all([
      tx.payment.count({ where: { orderId, gateway: "MONERAILS", status: "PENDING", createdAt: { gt: new Date(now - 2 * MINUTE) } } }),
      tx.payment.count({ where: { orderId, createdAt: { gt: new Date(now - 60 * MINUTE) } } }),
      tx.payment.count({ where: { phone, createdAt: { gt: new Date(now - 15 * MINUTE) } } }),
    ]);
    if (running > 0) return { error: "Un paiement est déjà en cours : regardez votre téléphone." };
    // Empêche de bombarder un numéro de demandes de paiement.
    if (recentOrder >= 6 || recentPhone >= 6) return { error: "Trop d'essais. Patientez quelques minutes avant de recommencer." };

    const { amount, currency, fcfa } = quote(order.total, country, provider, rates);
    const payment = await tx.payment.create({
      data: { orderId, gateway: card ? "MONEROO" : "MONERAILS", country, amount, currency, amountFcfa: fcfa, provider, phone, test: mode === "sandbox" },
    });
    await tx.order.update({ where: { id: orderId }, data: { status: "AWAITING_PAYMENT", paymentProvider: provider } });
    return { payment };
  });
  if (created.error || !created.payment) return { error: created.error };

  after(ensureWebhook);
  return card ? submitCard(created.payment) : submit(created.payment);
}

// Ouvre la page de paiement par carte. Rien n'est débité tant que l'acheteur n'y a pas
// saisi sa carte : en cas de doute, on peut donc recommencer sans risque.
async function submitCard(payment: Payment): Promise<{ error?: string; url?: string }> {
  const order = await prisma.order.findUniqueOrThrow({
    where: { id: payment.orderId },
    select: { reference: true, accessToken: true, customer: { select: { firstName: true, lastName: true, email: true } }, store: { select: { name: true } } },
  });
  try {
    const { id, checkout_url: url } = await createCardPayment({
      reference: payment.id,
      amount: payment.amount,
      currency: payment.currency,
      description: `${order.reference} - ${order.store.name}`,
      returnUrl: `${appUrl()}/pay/${order.accessToken}`,
      customer: order.customer,
    });
    if (!/^https:\/\//.test(url)) throw new GatewayError(400, "card", "Adresse de paiement invalide");
    await prisma.payment.update({ where: { id: payment.id }, data: { externalId: id, actionType: "redirect", actionUrl: url } });
    return { url };
  } catch (error) {
    if (!(error instanceof GatewayError)) throw error;
    console.error("Carte", payment.id, error.status, error.message);
    await closeFailed(payment, MESSAGES.card);
    return { error: MESSAGES.card };
  }
}

async function applyCard(payment: Payment, card: CardPayment) {
  const currency = typeof card.currency === "string" ? card.currency : card.currency.code;
  if (
    card.id !== payment.externalId ||
    card.metadata?.payment_id !== payment.id ||
    Number(card.amount) !== payment.amount ||
    currency !== payment.currency ||
    (card.environment === "sandbox") !== payment.test
  ) {
    throw new Error(`Réponse incohérente de Moneroo pour le paiement ${payment.id}`);
  }
  if (card.status === "success") return succeed(payment, card.id, null);
  if (card.status === "failed") return closeFailed(payment, "Le paiement par carte a été refusé. Vérifiez votre carte, puis réessayez.");
  if (card.status === "cancelled") return closeFailed(payment, "Le paiement par carte a été annulé.");
  // Page ouverte puis abandonnée. Si l'acheteur paie quand même, la notification rouvrira le dossier.
  if (Date.now() - payment.createdAt.getTime() > 24 * 60 * MINUTE) await closeFailed(payment, "Le délai pour payer est dépassé.");
}

async function succeed(payment: Payment, externalId: string, fee: number | null) {
  // La commande d'abord : si l'écriture suivante échoue, une relecture refera les deux sans double crédit.
  const completed = await completeOrder(payment.orderId, externalId, { test: payment.test, paid: payment.amountFcfa });
  await prisma.payment.update({
    where: { id: payment.id },
    data: { status: "SUCCEEDED", externalId, fee: fee === null ? null : Math.round((fee * payment.amountFcfa) / payment.amount), actionType: null, error: null },
  });
  // L'argent vient d'arriver : la part de SaDo part tout de suite, puis les retraits qui attendaient des fonds.
  if (completed) {
    after(async () => {
      await payMerchant().catch((error) => console.error("Versement de la commission", error instanceof Error ? error.name : "erreur"));
      await retryWithdrawals();
    });
  }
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
      currency: payment.currency,
      country: payment.country,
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
    collection.currency !== payment.currency ||
    collection.livemode === payment.test ||
    (payment.externalId && payment.externalId !== collection.id)
  ) {
    throw new Error(`Réponse incohérente du prestataire pour le paiement ${payment.id}`);
  }

  if (collection.status === "succeeded") return succeed(payment, collection.id, collection.fee);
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
    if (payment.gateway === "MONEROO") {
      if (payment.externalId) return await applyCard(payment, await getCardPayment(payment.externalId));
      if (payment.status === "PENDING" && Date.now() - payment.createdAt.getTime() > 2 * MINUTE) await closeFailed(payment, MESSAGES.card);
      return;
    }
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
  if (!payment?.externalId || payment.gateway !== "MONERAILS" || payment.status !== "PENDING") return { error: "Ce paiement n'attend pas de code." };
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
