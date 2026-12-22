"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { requireAdmin, requireFreshAuth } from "@/lib/auth";
import { getCommissionPercent, setCommissionPercent } from "@/lib/commission";
import { formValues, type FormState } from "@/lib/forms";
import { LEGAL_FIELDS, saveLegalInfo, type LegalInfo } from "@/lib/legal";
import { prisma } from "@/lib/prisma";
import { logSecurity } from "@/lib/security-events";
import { processWithdrawal } from "@/lib/withdrawals";
import { FACE_LABELS } from "@/lib/kyc-fields";
import { runFaceCheck, setAutoKyc, tellSeller } from "@/lib/kyc-review";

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

// Relance la reconnaissance faciale (dossier envoyé avant son arrivée, ou analyse échouée).
export async function recheckFaces(id: string): Promise<FormState> {
  await requireAdmin();
  const verdict = await runFaceCheck(id, { notify: false });
  revalidatePath("/admin/kyc", "layout");
  return verdict ? { success: `Analyse terminée : ${FACE_LABELS[verdict] ?? verdict}.` } : { error: "Dossier introuvable." };
}

export async function toggleAutoKyc(on: boolean): Promise<FormState> {
  const user = await requireAdmin();
  await setAutoKyc(on);
  await logSecurity(user, "ADMIN_KYC", on ? "Validation automatique activée" : "Validation automatique coupée");
  revalidatePath("/admin", "layout");
  return { success: on ? "Validation automatique activée." : "Validation automatique coupée." };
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
