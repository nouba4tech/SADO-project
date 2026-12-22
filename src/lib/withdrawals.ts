import "server-only";
import type { Prisma } from "@prisma/client";
import { after } from "next/server";
import { notifyAdmins } from "./admins";
import { appUrl } from "./app-url";
import { sendEmail } from "./email";
import { formatFCFA, formatMoney } from "./format";
import { GatewayError, createPayout, findPayout, getPayout, type Payout } from "./monerails";
import { mobilePhone, paymentMethodLabel, paymentMode } from "./payments";
import { prisma } from "./prisma";
import { allow } from "./rate-limit";

// Versement automatique des retraits aux vendeurs.

// Refus dus au numéro ou à l'opérateur : on rend l'argent au vendeur, avec l'explication.
const SELLER_ERRORS: Record<string, string> = {
  recipient_invalid: "L'opérateur ne reconnaît pas ce numéro. Corrigez votre compte de retrait.",
  phone_invalid: "Numéro invalide. Corrigez votre compte de retrait.",
  operator_phone_mismatch: "Ce numéro n'appartient pas à l'opérateur choisi. Corrigez votre compte de retrait.",
  test_phone_required: "Mode test : seul le numéro 235 00 00 00 01 est accepté.",
  provider_declined: "L'opérateur a refusé le versement.",
  amount_too_small: "Montant trop petit pour cet opérateur.",
  amount_too_large: "Montant supérieur au maximum de l'opérateur. Faites plusieurs retraits.",
};

// Le retrait et sa ligne du grand livre changent ensemble. Un refus rend l'argent au solde.
export async function settleWithdrawal(id: string, status: "CONFIRMED" | "REJECTED", note: string, fee?: number | null) {
  const withdrawal = await prisma.$transaction(async (tx) => {
    const updated = await tx.withdrawal.updateMany({ where: { id, status: "PENDING" }, data: { status, note, fee, lastError: null, processedAt: new Date() } });
    if (updated.count === 0) return null;
    await tx.transaction.updateMany({ where: { withdrawalId: id }, data: { status } });
    return tx.withdrawal.findUnique({ where: { id }, include: { store: { select: { id: true, owner: { select: { email: true } } } } } });
  });
  if (!withdrawal) return false;

  const { store, amount, provider, phone, test, sent, currency } = withdrawal;
  const paid = status === "CONFIRMED";
  after(() =>
    sendEmail({
      to: store.owner.email,
      subject: `${test ? "[Test] " : ""}Retrait ${paid ? "versé" : "refusé"} : ${formatFCFA(amount)}`,
      heading: paid ? "Votre retrait est versé" : "Votre retrait n'a pas abouti",
      lines: paid
        ? [`${formatMoney(sent, currency)} ont été envoyés vers ${paymentMethodLabel(provider)} ${phone}.`]
        : [`Le montant de ${formatFCFA(amount)} est de nouveau disponible dans votre solde.`, note],
      action: { label: "Voir mes transactions", url: `${appUrl()}/dashboard/${store.id}/transactions` },
    }),
  );
  return true;
}

// Plus assez d'argent dans une devise : les administrateurs sont prévenus, une fois par jour.
async function alertTreasury(currency: string) {
  if (!(await allow("treasury", currency, 1, 24 * 60 * 60))) return;
  const waiting = await prisma.withdrawal.aggregate({ where: { status: "PENDING", currency }, _sum: { sent: true }, _count: true });
  await notifyAdmins({
      subject: `Solde ${currency} à approvisionner`,
      heading: "Des retraits attendent",
      lines: [
        `${waiting._count} retrait(s) pour ${formatMoney(waiting._sum.sent ?? 0, currency)} attendent : le solde ${currency} chez Monerails ne suffit pas.`,
        "Demandez à Monerails de convertir une autre devise ou approvisionnez ce solde. Les retraits repartiront tout seuls.",
      ],
      action: { label: "Voir la trésorerie", url: `${appUrl()}/admin` },
  });
}

// Retrait bloqué pour une autre raison (clé refusée, plafond...) : prévenir l'équipe, une fois par jour et par cause.
async function alertBlocked(code: string, detail: string) {
  if (!(await allow("payout-blocked", code, 1, 24 * 60 * 60))) return;
  await notifyAdmins({
    subject: "Retraits bloqués",
    heading: "Des retraits n'arrivent pas à partir",
    lines: [`Monerails répond : ${code}. ${detail}`.slice(0, 300), "SaDo réessaie tout seul. Si le message continue, contactez Monerails."],
    action: { label: "Voir les retraits", url: `${appUrl()}/admin/withdrawals` },
  });
}

async function applyPayout(id: string, expected: { reference: string; amount: number; sent: number; currency: string; test: boolean }, payout: Payout) {
  if (payout.client_reference !== expected.reference || payout.amount !== expected.sent || payout.currency !== expected.currency || payout.livemode === expected.test) {
    throw new Error(`Réponse incohérente du prestataire pour le retrait ${id}`);
  }
  await prisma.withdrawal.updateMany({ where: { id, status: "PENDING" }, data: { externalId: payout.id, lastError: null } });
  if (payout.status === "succeeded") await settleWithdrawal(id, "CONFIRMED", `Réf. ${payout.id.slice(0, 8)}`, payout.fee === null ? null : Math.round((payout.fee * expected.amount) / expected.sent));
  if (payout.status === "failed") await settleWithdrawal(id, "REJECTED", "L'opérateur n'a pas pu effectuer le versement. Vérifiez votre numéro, puis réessayez.");
}

// Envoie un retrait, ou relit son état s'il est déjà parti. Peut être rappelé sans
// risque : la référence (id + numéro d'essai) empêche tout double versement.
export async function processWithdrawal(id: string) {
  const mode = paymentMode();
  const w = await prisma.withdrawal.findUnique({ where: { id }, include: { store: { select: { owner: { select: { name: true } } } } } });
  if (!w || w.status !== "PENDING") return;

  if (w.test && mode !== "sandbox") {
    // Argent fictif : aucun versement réel, quoi qu'il arrive.
    await settleWithdrawal(id, mode === "simulation" ? "CONFIRMED" : "REJECTED", mode === "simulation" ? "Versement simulé" : "Argent du mode test : non versé.");
    return;
  }
  if (mode !== (w.test ? "sandbox" : "live")) return;

  // Un seul traitement à la fois.
  const claimed = await prisma.withdrawal.updateMany({
    where: { id, status: "PENDING", attempt: w.attempt, OR: [{ lastTryAt: null }, { lastTryAt: { lt: new Date(Date.now() - 30_000) } }] },
    data: { lastTryAt: new Date() },
  });
  if (claimed.count === 0) return;

  const reference = `${w.id}-${w.attempt}`;
  const expected = { reference, amount: w.amount, sent: w.sent, currency: w.currency, test: w.test };
  try {
    if (w.externalId) return await applyPayout(id, expected, await getPayout(w.externalId));
    const phone = mobilePhone(w.country, w.phone);
    if (!phone) {
      await settleWithdrawal(id, "REJECTED", "Le numéro ne correspond pas au pays du compte de retrait. Corrigez-le.");
      return;
    }
    // Déjà essayé sans réponse claire : on vérifie d'abord si le versement existe.
    const existing = w.lastTryAt ? await findPayout(reference) : null;
    await applyPayout(id, expected, existing ?? (await createPayout({ reference, amount: w.sent, currency: w.currency, country: w.country, provider: w.provider, phone, name: w.store.owner.name })));
  } catch (error) {
    console.error("Versement", id, error);
    if (error instanceof GatewayError && error.refused && !w.externalId) {
      const message = SELLER_ERRORS[error.code];
      if (message) {
        await settleWithdrawal(id, "REJECTED", message);
        return;
      }
      // Solde SaDo insuffisant, plafond, clé refusée... : nouvel essai plus tard, avec une nouvelle référence.
      if (error.code === "balance_insufficient") after(() => alertTreasury(w.currency));
      else after(() => alertBlocked(error.code, error.message));
      await prisma.withdrawal.updateMany({ where: { id, status: "PENDING" }, data: { attempt: { increment: 1 }, lastError: `${error.code} : ${error.message}`.slice(0, 300) } });
      return;
    }
    await prisma.withdrawal.updateMany({ where: { id, status: "PENDING" }, data: { lastError: (error instanceof Error ? error.message : "Erreur").slice(0, 300) } });
  }
}

export async function retryWithdrawals(where: Prisma.WithdrawalWhereInput = {}, take = 20) {
  const list = await prisma.withdrawal.findMany({ where: { ...where, status: "PENDING" }, orderBy: { createdAt: "asc" }, take, select: { id: true } });
  for (const { id } of list) await processWithdrawal(id);
}
