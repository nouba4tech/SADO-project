"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireFreshAuth, requireStoreOwner } from "@/lib/auth";
import { checkCode, sendCode } from "@/lib/auth-codes";
import { MIN_WITHDRAWAL, getBalance } from "@/lib/balance";
import { formValues, issuesToFields, parseAmount, phoneSchema, type FormState } from "@/lib/forms";
import { formatFCFA, formatMoney } from "@/lib/format";
import { identityVerified } from "@/lib/kyc";
import { getRates } from "@/lib/fx";
import { mobilePhone, paymentMethodLabel, paymentsAreLive, payoutOperators, payoutQuote } from "@/lib/payments";
import { prisma } from "@/lib/prisma";
import { logSecurity } from "@/lib/security-events";
import { processWithdrawal } from "@/lib/withdrawals";

const payoutSchema = z
  .object({ country: z.string(), provider: z.string(), phone: phoneSchema })
  .refine((v) => payoutOperators(v.country).some((p) => p.id === v.provider), { path: ["provider"], message: "Choisissez un opérateur." })
  .refine((v) => mobilePhone(v.country, v.phone), { path: ["phone"], message: "Ce numéro ne correspond pas au pays choisi." })
  .transform((v) => ({ ...v, phone: `+${mobilePhone(v.country, v.phone)}` }));

export async function savePayoutMethod(storeId: string, _: FormState, formData: FormData): Promise<FormState> {
  await requireStoreOwner(storeId);
  const { user } = await requireFreshAuth(`/dashboard/${storeId}/settings?tab=retrait`);
  const parsed = payoutSchema.safeParse({ country: String(formData.get("country") ?? ""), provider: String(formData.get("provider") ?? ""), phone: String(formData.get("phone") ?? "") });
  if (!parsed.success) return { fieldErrors: issuesToFields(parsed.error), values: formValues(formData) };
  const previous = await prisma.payoutMethod.findUnique({ where: { storeId } });
  await prisma.payoutMethod.upsert({ where: { storeId }, create: { storeId, ...parsed.data }, update: parsed.data });
  if (previous?.phone !== parsed.data.phone || previous.provider !== parsed.data.provider) {
    await logSecurity(user, "PAYOUT_CHANGED", `${paymentMethodLabel(parsed.data.provider)} ${parsed.data.phone}`);
  }
  revalidatePath(`/dashboard/${storeId}`, "layout");
  return { success: "Compte de retrait enregistré." };
}

export type WithdrawState = FormState & { codeSent?: string; received?: string };

// En deux temps : le montant est vérifié et un code à 5 chiffres part par e-mail, puis
// le code confirme exactement ce retrait (même montant, même numéro).
export async function requestWithdrawal(storeId: string, _: WithdrawState, formData: FormData): Promise<WithdrawState> {
  const { store } = await requireStoreOwner(storeId);
  const { user } = await requireFreshAuth(`/dashboard/${storeId}/transactions`);
  if (store.suspendedAt) return { error: "Boutique suspendue : les retraits sont bloqués. Contactez l'équipe SaDo." };
  if (!(await identityVerified(user.id))) return { error: "Vérifiez d'abord votre identité." };
  const values = formValues(formData);
  const amount = parseAmount(values.amount);
  if (!(amount >= MIN_WITHDRAWAL)) return { values, fieldErrors: { amount: `Le retrait minimum est de ${formatFCFA(MIN_WITHDRAWAL)}.` } };

  const account = await prisma.payoutMethod.findUnique({ where: { storeId } });
  if (!account) return { values, error: "Enregistrez d'abord votre compte de retrait." };
  const context = [storeId, amount, account.country, account.provider, account.phone].join(":");
  const quote = payoutQuote(amount, account.country, await getRates());
  if (!quote) return { values, error: "Le taux de change est momentanément indisponible. Réessayez dans quelques minutes." };
  const target = `${paymentMethodLabel(account.provider)} ${account.phone}`;
  // Hors franc CFA, la somme reçue est annoncée avant de confirmer.
  const received = quote.currency === "XAF" || quote.currency === "XOF" ? undefined : formatMoney(quote.sent, quote.currency);
  if (values.intent !== "confirm") {
    const { available } = await getBalance(storeId);
    if (amount > available) return { values, fieldErrors: { amount: `Votre solde disponible est de ${formatFCFA(available)}.` } };
    const error = await sendCode(user.id, "WITHDRAWAL", user.email, context, `Retrait de ${formatFCFA(amount)}${received ? ` (${received})` : ""} vers ${target}.`);
    return error ? { values, error } : { values, codeSent: user.email, received };
  }
  const code = (values.code ?? "").replace(/\s/g, "");
  if (!/^\d{5}$/.test(code) || (await checkCode(user.id, "WITHDRAWAL", code, context)) !== user.email) {
    return { values, codeSent: user.email, received, fieldErrors: { code: "Code incorrect ou expiré." } };
  }

  const result = await prisma.$transaction(async (tx) => {
    // Verrou sur la boutique : deux demandes simultanées passent l'une après l'autre,
    // la seconde voit donc le solde déjà diminué par la première.
    await tx.$queryRaw`SELECT "id" FROM "Store" WHERE "id" = ${storeId} FOR UPDATE`;
    const method = await tx.payoutMethod.findUnique({ where: { storeId } });
    if (!method || method.phone !== account.phone || method.provider !== account.provider || method.country !== account.country) return "Votre compte de retrait vient de changer. Recommencez.";
    const { available } = await getBalance(storeId, tx);
    if (amount > available) return `Votre solde disponible est de ${formatFCFA(available)}.`;

    const test = !paymentsAreLive();
    const withdrawal = await tx.withdrawal.create({ data: { storeId, amount, ...quote, country: method.country, provider: method.provider, phone: method.phone, test } });
    await tx.transaction.create({
      data: {
        storeId,
        type: "WITHDRAWAL",
        status: "PENDING",
        amount: -amount,
        description: `Retrait vers ${target}${received ? ` : ${received}` : ""}`,
        withdrawalId: withdrawal.id,
        test,
      },
    });
    return { id: withdrawal.id };
  });
  if (typeof result === "string") return { values, fieldErrors: { amount: result } };

  await logSecurity(user, "WITHDRAWAL", `${formatFCFA(amount)} vers ${target}`);
  // Versement immédiat, sans intervention humaine.
  await processWithdrawal(result.id);
  const done = await prisma.withdrawal.findUniqueOrThrow({ where: { id: result.id }, select: { status: true, note: true } });
  revalidatePath(`/dashboard/${storeId}/transactions`);
  revalidatePath(`/dashboard/${storeId}`);
  if (done.status === "REJECTED") return { values, error: done.note ?? "Le versement n'a pas abouti." };
  return { success: done.status === "CONFIRMED" ? "Retrait versé." : "Retrait envoyé : vous le recevrez sur votre téléphone dans quelques instants." };
}
