"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { appUrl } from "@/lib/app-url";
import { setCommissionPercent } from "@/lib/commission";
import { sendEmail } from "@/lib/email";
import type { FormState } from "@/lib/forms";
import { formatFCFA } from "@/lib/format";
import { payoutLabel } from "@/lib/payments";
import { prisma } from "@/lib/prisma";

export async function saveCommission(_: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const raw = String(formData.get("percent") ?? "").trim().replace(",", ".");
  const percent = Number(raw);
  if (!/^\d{1,2}(\.\d{1,2})?$/.test(raw) || percent > 50) return { values: { percent: raw }, fieldErrors: { percent: "Entre 0 et 50 %." } };
  await setCommissionPercent(percent);
  revalidatePath("/admin");
  return { success: "Commission enregistrée. Elle s'applique aux prochaines commandes." };
}

// Validation ou refus d'un retrait. Le retrait et sa ligne du grand livre changent
// ensemble ; un refus rend automatiquement l'argent au solde du vendeur.
export async function processWithdrawal(id: string, _: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const decision = formData.get("decision");
  const note = String(formData.get("note") ?? "").trim().slice(0, 200);
  if (decision !== "confirm" && decision !== "reject") return { error: "Choisissez une décision." };
  if (!note) {
    return { error: decision === "confirm" ? "Indiquez la référence du transfert Mobile Money." : "Indiquez le motif du refus : le vendeur le verra." };
  }
  const status = decision === "confirm" ? "CONFIRMED" : "REJECTED";

  const withdrawal = await prisma.$transaction(async (tx) => {
    const updated = await tx.withdrawal.updateMany({ where: { id, status: "PENDING" }, data: { status, note, processedAt: new Date() } });
    if (updated.count === 0) return null;
    await tx.transaction.updateMany({ where: { withdrawalId: id }, data: { status } });
    return tx.withdrawal.findUnique({ where: { id }, include: { store: { select: { id: true, name: true, owner: { select: { email: true } } } } } });
  });
  if (!withdrawal) return { error: "Ce retrait a déjà été traité." };

  const { store, amount, provider, phone, test } = withdrawal;
  const paid = status === "CONFIRMED";
  after(() =>
    sendEmail({
      to: store.owner.email,
      subject: `${test ? "[Test] " : ""}Retrait ${paid ? "versé" : "refusé"} : ${formatFCFA(amount)}`,
      heading: paid ? "Votre retrait est versé" : "Votre retrait est refusé",
      lines: paid
        ? [`${formatFCFA(amount)} ont été envoyés vers ${payoutLabel(provider)} ${phone}.`, `Référence : ${note}`]
        : [`Votre demande de ${formatFCFA(amount)} n'a pas été acceptée. Le montant est de nouveau disponible dans votre solde.`, `Motif : ${note}`],
      action: { label: "Voir mes transactions", url: `${appUrl()}/dashboard/${store.id}/transactions` },
    }),
  );
  revalidatePath("/admin", "layout");
  revalidatePath(`/dashboard/${store.id}`, "layout");
  return { success: "Retrait traité." };
}
