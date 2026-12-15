"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { setCommissionPercent } from "@/lib/commission";
import type { FormState } from "@/lib/forms";
import { prisma } from "@/lib/prisma";
import { processWithdrawal } from "@/lib/withdrawals";

export async function saveCommission(_: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const raw = String(formData.get("percent") ?? "").trim().replace(",", ".");
  const percent = Number(raw);
  if (!/^\d{1,2}(\.\d{1,2})?$/.test(raw) || percent > 50) return { values: { percent: raw }, fieldErrors: { percent: "Entre 0 et 50 %." } };
  await setCommissionPercent(percent);
  revalidatePath("/admin");
  return { success: "Commission enregistrée. Elle s'applique aux prochaines commandes." };
}

// Les versements sont automatiques ; ce bouton force un nouvel essai immédiat.
export async function retryWithdrawal(id: string) {
  await requireAdmin();
  await processWithdrawal(id);
  const withdrawal = await prisma.withdrawal.findUnique({ where: { id }, select: { status: true, lastError: true } });
  revalidatePath("/admin", "layout");
  if (withdrawal?.lastError) return { error: withdrawal.lastError };
  return { success: withdrawal?.status === "PENDING" ? "Toujours en cours." : "Retrait traité." };
}
