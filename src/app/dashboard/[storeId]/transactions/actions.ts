"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireFreshAuth, requireStoreOwner } from "@/lib/auth";
import { MIN_WITHDRAWAL, getBalance } from "@/lib/balance";
import { formValues, issuesToFields, parseAmount, phoneSchema, type FormState } from "@/lib/forms";
import { formatFCFA } from "@/lib/format";
import { PAYOUT_PROVIDERS, payoutLabel, paymentsAreLive } from "@/lib/payments";
import { prisma } from "@/lib/prisma";
import { logSecurity } from "@/lib/security-events";
import { processWithdrawal } from "@/lib/withdrawals";

const payoutSchema = z.object({
  provider: z.enum(PAYOUT_PROVIDERS.map((p) => p.id), "Choisissez un opérateur."),
  phone: phoneSchema,
});

export async function savePayoutMethod(storeId: string, _: FormState, formData: FormData): Promise<FormState> {
  await requireStoreOwner(storeId);
  const { user } = await requireFreshAuth(`/dashboard/${storeId}/settings?tab=retrait`);
  const parsed = payoutSchema.safeParse({ provider: formData.get("provider"), phone: String(formData.get("phone") ?? "") });
  if (!parsed.success) return { fieldErrors: issuesToFields(parsed.error), values: formValues(formData) };
  const previous = await prisma.payoutMethod.findUnique({ where: { storeId } });
  await prisma.payoutMethod.upsert({ where: { storeId }, create: { storeId, ...parsed.data }, update: parsed.data });
  if (previous?.phone !== parsed.data.phone || previous.provider !== parsed.data.provider) {
    await logSecurity(user, "PAYOUT_CHANGED", `${payoutLabel(parsed.data.provider)} ${parsed.data.phone}`);
  }
  revalidatePath(`/dashboard/${storeId}`, "layout");
  return { success: "Compte de retrait enregistré." };
}

export async function requestWithdrawal(storeId: string, _: FormState, formData: FormData): Promise<FormState> {
  const { store } = await requireStoreOwner(storeId);
  await requireFreshAuth(`/dashboard/${storeId}/transactions`);
  if (store.suspendedAt) return { error: "Boutique suspendue : les retraits sont bloqués. Contactez l'équipe SaDo." };
  const values = formValues(formData);
  const amount = parseAmount(values.amount);
  if (!(amount >= MIN_WITHDRAWAL)) return { values, fieldErrors: { amount: `Le retrait minimum est de ${formatFCFA(MIN_WITHDRAWAL)}.` } };

  const result = await prisma.$transaction(async (tx) => {
    // Verrou sur la boutique : deux demandes simultanées passent l'une après l'autre,
    // la seconde voit donc le solde déjà diminué par la première.
    await tx.$queryRaw`SELECT "id" FROM "Store" WHERE "id" = ${storeId} FOR UPDATE`;
    const method = await tx.payoutMethod.findUnique({ where: { storeId } });
    if (!method) return "Enregistrez d'abord votre compte de retrait.";
    const { available } = await getBalance(storeId, tx);
    if (amount > available) return `Votre solde disponible est de ${formatFCFA(available)}.`;

    const test = !paymentsAreLive();
    const withdrawal = await tx.withdrawal.create({ data: { storeId, amount, provider: method.provider, phone: method.phone, test } });
    await tx.transaction.create({
      data: {
        storeId,
        type: "WITHDRAWAL",
        status: "PENDING",
        amount: -amount,
        description: `Retrait vers ${payoutLabel(method.provider)} ${method.phone}`,
        withdrawalId: withdrawal.id,
        test,
      },
    });
    return { id: withdrawal.id };
  });
  if (typeof result === "string") return { values, fieldErrors: { amount: result } };

  // Versement immédiat, sans intervention humaine.
  await processWithdrawal(result.id);
  const done = await prisma.withdrawal.findUniqueOrThrow({ where: { id: result.id }, select: { status: true, note: true } });
  revalidatePath(`/dashboard/${storeId}/transactions`);
  revalidatePath(`/dashboard/${storeId}`);
  if (done.status === "REJECTED") return { values, error: done.note ?? "Le versement n'a pas abouti." };
  return { success: done.status === "CONFIRMED" ? "Retrait versé." : "Retrait envoyé : vous le recevrez sur votre téléphone dans quelques instants." };
}
