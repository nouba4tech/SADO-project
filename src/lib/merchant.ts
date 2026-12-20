import "server-only";
import { GatewayError, createPayout, findPayout, getBalances, getPayout, type Payout } from "./monerails";
import { getRates } from "./fx";
import { paymentMode, payoutCurrency, payoutFee } from "./payments";
import { prisma } from "./prisma";

// Versement automatique de la commission SaDo vers le compte marchand, dès qu'une vente est payée.
// Le numéro est secret : lu dans MERCHANT_PHONE, jamais affiché, ni enregistré, ni journalisé.
// On ne verse que le gain réel, frais du prestataire déduits : l'argent des vendeurs n'y entre jamais.

const DAY = 24 * 60 * 60 * 1000;
export const MIN_MERCHANT_PAYOUT = 500;
// Estimations prudentes, utilisées tant que les frais exacts ne sont pas connus.
const COLLECTION_FEE = 0.07;
const PAYOUT_FEE = 0.035;

const OPERATORS: Record<string, string> = { ORANGE_MONEY: "Orange Money", MTN_MONEY: "MTN MoMo" };

function merchantAccount() {
  const phone = (process.env.MERCHANT_PHONE ?? "").replace(/\D/g, "");
  const provider = process.env.MERCHANT_PROVIDER ?? "";
  return /^2376\d{8}$/.test(phone) && Object.hasOwn(OPERATORS, provider) ? { phone, provider } : null;
}

// Pour l'administration : l'opérateur seulement, aucun chiffre du numéro.
export function merchantLabel() {
  const account = merchantAccount();
  return account ? OPERATORS[account.provider] : null;
}

export async function merchantGain() {
  const real = { test: false };
  const counted = { in: ["PENDING", "CONFIRMED"] as ("PENDING" | "CONFIRMED")[] };
  const [commission, fees, feesUnknown, outFees, outUnknown, ledger, methods, waiting, sent, sentUnknown] = await Promise.all([
    prisma.order.aggregate({ where: { ...real, status: "COMPLETED" }, _sum: { fees: true, paymentFee: true } }),
    prisma.payment.aggregate({ where: { ...real, status: "SUCCEEDED" }, _sum: { fee: true } }),
    prisma.payment.aggregate({ where: { ...real, status: "SUCCEEDED", fee: null }, _sum: { amountFcfa: true } }),
    prisma.withdrawal.aggregate({ where: { ...real, status: counted }, _sum: { fee: true } }),
    prisma.withdrawal.groupBy({ by: ["country"], where: { ...real, status: counted, fee: null }, _sum: { amount: true } }),
    prisma.transaction.groupBy({ by: ["storeId"], where: { ...real, status: counted }, _sum: { amount: true } }),
    prisma.payoutMethod.findMany({ select: { storeId: true, country: true } }),
    prisma.withdrawal.groupBy({ by: ["currency"], where: { ...real, status: "PENDING" }, _sum: { amount: true } }),
    prisma.merchantPayout.aggregate({ where: { status: counted }, _sum: { amount: true, fee: true } }),
    prisma.merchantPayout.aggregate({ where: { status: counted, fee: null }, _sum: { amount: true } }),
  ]);
  const sum = (n: number | null) => n ?? 0;

  // Ce qui reste dû aux vendeurs (en FCFA, par devise de versement), et les frais que SaDo
  // paiera pour le leur envoyer.
  const owed: Record<string, number> = {};
  let payoutCost = 0;
  const countries = new Map(methods.map((m) => [m.storeId, m.country]));
  for (const { storeId, _sum } of ledger) {
    const due = Math.max(0, sum(_sum.amount));
    const country = countries.get(storeId) ?? "TD";
    owed[payoutCurrency(country)] = (owed[payoutCurrency(country)] ?? 0) + due;
    payoutCost += due * payoutFee(country);
  }
  for (const { country, _sum } of outUnknown) payoutCost += sum(_sum.amount) * payoutFee(country);
  for (const { currency, _sum } of waiting) owed[currency] = (owed[currency] ?? 0) + sum(_sum.amount);

  const gain =
    sum(commission._sum.fees) +
    sum(commission._sum.paymentFee) -
    sum(fees._sum.fee) -
    sum(feesUnknown._sum.amountFcfa) * COLLECTION_FEE -
    sum(outFees._sum.fee) -
    payoutCost -
    sum(sent._sum.amount) -
    sum(sent._sum.fee) -
    sum(sentUnknown._sum.amount) * PAYOUT_FEE;
  return { gain: Math.floor(gain), payable: Math.max(0, Math.floor(gain / (1 + PAYOUT_FEE))), owed };
}

// Par devise : ce qui est disponible, ce qui est dû aux vendeurs et ce qui manque, en FCFA.
// null si Monerails ne répond pas.
export async function treasury(owed: Record<string, number>) {
  const [balances, rates] = await Promise.all([getBalances().catch(() => null), getRates()]);
  if (!balances) return null;
  return [...new Set(["XAF", ...Object.keys(balances), ...Object.keys(owed)])].map((currency) => {
    const rate = currency === "XAF" || currency === "XOF" ? 1 : rates[currency];
    const local = balances[currency] ?? 0;
    const available = rate ? Math.floor(local / rate) : 0;
    const due = owed[currency] ?? 0;
    return { currency, local, available, due, missing: Math.max(0, due - available) };
  });
}

async function apply(id: string, amount: number, payout: Payout) {
  if (payout.client_reference !== id || payout.amount !== amount || payout.currency !== "XAF" || !payout.livemode) {
    throw new Error("Réponse incohérente du prestataire");
  }
  const status = payout.status === "succeeded" ? "CONFIRMED" : payout.status === "failed" ? "REJECTED" : "PENDING";
  await prisma.merchantPayout.updateMany({
    where: { id, status: "PENDING" },
    data: {
      externalId: payout.id,
      fee: payout.fee,
      status,
      lastError: status === "REJECTED" ? "L'opérateur n'a pas pu effectuer le versement." : null,
      processedAt: status === "PENDING" ? null : new Date(),
    },
  });
}

const ERRORS: Record<string, string> = {
  operator_phone_mismatch: "Le numéro n'appartient pas à cet opérateur.",
  recipient_invalid: "L'opérateur ne reconnaît pas ce numéro.",
  phone_invalid: "Numéro invalide.",
  balance_insufficient: "Solde Monerails insuffisant.",
};

// Envoie un versement ou relit son état. La référence unique empêche tout double envoi.
async function processMerchantPayout(id: string) {
  const account = merchantAccount();
  const claimed = await prisma.merchantPayout.updateMany({
    where: { id, status: "PENDING", OR: [{ lastTryAt: null }, { lastTryAt: { lt: new Date(Date.now() - 60_000) } }] },
    data: { lastTryAt: new Date() },
  });
  if (claimed.count === 0) return;
  const payout = await prisma.merchantPayout.findUniqueOrThrow({ where: { id } });
  try {
    const existing = payout.externalId ? await getPayout(payout.externalId) : await findPayout(id);
    if (existing) return await apply(id, payout.amount, existing);
    if (!account) return;
    await apply(id, payout.amount, await createPayout({ reference: id, amount: payout.amount, currency: "XAF", provider: account.provider, phone: account.phone, name: "SaDo", country: "CM", description: "Commission SaDo" }));
  } catch (error) {
    const gateway = error instanceof GatewayError ? error : null;
    // Seulement le code d'erreur : le message du prestataire pourrait citer le numéro.
    const code = gateway?.code ?? "réponse incohérente";
    console.error("Versement de la commission", id, code);
    const refused = gateway?.refused && !payout.externalId;
    await prisma.merchantPayout.updateMany({
      where: { id, status: "PENDING" },
      data: { lastError: ERRORS[code] ?? code, ...(refused ? { status: "REJECTED" as const, processedAt: new Date() } : {}) },
    });
  }
}

// Appelé après chaque vente payée, et par la tâche quotidienne qui rattrape le reste.
export async function payMerchant() {
  if (paymentMode() !== "live") return;
  const running = await prisma.merchantPayout.findMany({ where: { status: "PENDING" }, select: { id: true } });
  for (const { id } of running) await processMerchantPayout(id);
  if (!merchantAccount()) return;

  const { payable, owed } = await merchantGain();
  if (payable < MIN_MERCHANT_PAYOUT) return;
  // Dernier garde-fou : après ce versement, tout l'argent dû aux vendeurs doit rester chez
  // Monerails, y compris de quoi couvrir ce qui manque dans les autres devises.
  const funds = await treasury(owed);
  if (!funds) return;
  const xaf = funds.find((f) => f.currency === "XAF")!;
  const elsewhere = funds.reduce((total, f) => total + (f.currency === "XAF" ? 0 : f.missing), 0);
  if (xaf.available - Math.ceil(payable * (1 + PAYOUT_FEE)) < xaf.due + elsewhere) return;

  const created = await prisma.$transaction(async (tx) => {
    // Un seul versement à la fois. Après un refus, on attend un jour avant de réessayer.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(7235001)`;
    const recent = await tx.merchantPayout.count({ where: { OR: [{ status: "PENDING" }, { status: "REJECTED", createdAt: { gt: new Date(Date.now() - DAY) } }] } });
    if (recent) return null;
    // Recalculé sous le verrou : une autre vente a pu déjà emporter ce gain.
    const { payable: amount } = await merchantGain();
    return amount < MIN_MERCHANT_PAYOUT ? null : tx.merchantPayout.create({ data: { amount: Math.min(amount, payable) }, select: { id: true } });
  });
  if (created) await processMerchantPayout(created.id);
}
