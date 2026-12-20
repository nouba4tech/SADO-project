"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { appUrl } from "@/lib/app-url";
import { requireAdmin, requireFreshAuth } from "@/lib/auth";
import { getCommissionPercent, setCommissionPercent } from "@/lib/commission";
import { sendEmail } from "@/lib/email";
import { formValues, type FormState } from "@/lib/forms";
import { LEGAL_FIELDS, saveLegalInfo, type LegalInfo } from "@/lib/legal";
import { prisma } from "@/lib/prisma";
import { logSecurity } from "@/lib/security-events";
import { processWithdrawal } from "@/lib/withdrawals";

export async function saveCommission(_: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const { user } = await requireFreshAuth("/admin");
  const raw = String(formData.get("percent") ?? "").trim().replace(",", ".");
  const percent = Number(raw);
  if (!/^\d{1,2}(\.\d{1,2})?$/.test(raw) || percent > 50) return { values: { percent: raw }, fieldErrors: { percent: "Entre 0 et 50 %." } };
  const previous = await getCommissionPercent();
  await setCommissionPercent(percent);
  if (previous !== percent) await logSecurity(user, "ADMIN_COMMISSION", `De ${previous} % à ${percent} %`);
  revalidatePath("/", "layout");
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

export async function saveLegal(_: FormState, formData: FormData): Promise<FormState> {
  const user = await requireAdmin();
  const values = formValues(formData);
  const info = Object.fromEntries(LEGAL_FIELDS.map((f) => [f.id, (values[f.id] ?? "").trim().slice(0, 200)])) as LegalInfo;
  await saveLegalInfo(info);
  await logSecurity(user, "ADMIN_LEGAL");
  revalidatePath("/", "layout");
  return { success: "Informations enregistrées. Les pages légales sont à jour." };
}

export async function suspendStore(storeId: string, _: FormState, formData: FormData): Promise<FormState> {
  const user = await requireAdmin();
  const reason = String(formData.get("reason") ?? "").trim().slice(0, 200);
  if (reason.length < 3) return { fieldErrors: { reason: "Indiquez un motif : le vendeur le verra." } };
  const store = await prisma.store.update({ where: { id: storeId }, data: { suspendedAt: new Date(), suspendedReason: reason }, select: { name: true } });
  await logSecurity(user, "ADMIN_SUSPEND", `${store.name} : ${reason}`);
  revalidatePath("/admin/stores");
  return {};
}

export async function restoreStore(storeId: string) {
  const user = await requireAdmin();
  const store = await prisma.store.update({ where: { id: storeId }, data: { suspendedAt: null, suspendedReason: null }, select: { name: true } });
  await logSecurity(user, "ADMIN_RESTORE", store.name);
  revalidatePath("/admin/stores");
}

// ---------- Identité des vendeurs ----------

async function tellSeller(email: string, approved: boolean, reason?: string) {
  await sendEmail({
    to: email,
    subject: approved ? "Votre identité est vérifiée" : "Votre vérification d'identité est à refaire",
    heading: approved ? "Votre identité est vérifiée" : "Vérification à refaire",
    lines: approved ? ["Vous pouvez maintenant retirer vos gains."] : [`Motif : ${reason}`, "Envoyez de nouvelles photos depuis Paramètres, onglet Retrait."],
    action: { label: "Ouvrir SaDo", url: `${appUrl()}/dashboard` },
  });
}

export async function approveKyc(id: string): Promise<FormState> {
  const user = await requireAdmin();
  const updated = await prisma.kyc.updateMany({ where: { id, status: "PENDING" }, data: { status: "APPROVED", reviewedAt: new Date(), reason: null } });
  if (updated.count === 0) return { error: "Ce dossier a déjà été traité." };
  const kyc = await prisma.kyc.findUniqueOrThrow({ where: { id }, select: { fullName: true, user: { select: { email: true } } } });
  await logSecurity(user, "ADMIN_KYC", `Validée : ${kyc.fullName}`);
  after(() => tellSeller(kyc.user.email, true));
  revalidatePath("/admin/kyc", "layout");
  return { success: "Identité validée." };
}

export async function rejectKyc(id: string, _: FormState, formData: FormData): Promise<FormState> {
  const user = await requireAdmin();
  const reason = String(formData.get("reason") ?? "").trim().slice(0, 200);
  if (reason.length < 3) return { fieldErrors: { reason: "Indiquez un motif : le vendeur le verra." } };
  const updated = await prisma.kyc.updateMany({ where: { id, status: { not: "REJECTED" } }, data: { status: "REJECTED", reviewedAt: new Date(), reason } });
  if (updated.count === 0) return { error: "Ce dossier a déjà été traité." };
  const kyc = await prisma.kyc.findUniqueOrThrow({ where: { id }, select: { fullName: true, user: { select: { email: true } } } });
  await logSecurity(user, "ADMIN_KYC", `Refusée : ${kyc.fullName} (${reason})`);
  after(() => tellSeller(kyc.user.email, false, reason));
  revalidatePath("/admin/kyc", "layout");
  return {};
}
