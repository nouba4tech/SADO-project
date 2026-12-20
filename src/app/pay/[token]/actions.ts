"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { canManageStore } from "@/lib/auth";
import type { FormState } from "@/lib/forms";
import { startPayment, submitOtp, syncPayment } from "@/lib/gateway";
import { completeOrder, failOrder } from "@/lib/orders";
import { getRates } from "@/lib/fx";
import { canPayWithTestMoney, cardEnabled, methodsFor, paymentMode, quote } from "@/lib/payments";
import { prisma } from "@/lib/prisma";

async function findOrder(token: string) {
  return prisma.order.findUnique({
    where: { accessToken: String(token) },
    select: { id: true, status: true, storeId: true, total: true, paymentProvider: true, customer: { select: { country: true } }, store: { select: { suspendedAt: true } }, payments: { orderBy: { createdAt: "desc" }, take: 1, select: { id: true, status: true } } },
  });
}

// Appelée toutes les 4 secondes par la page de paiement.
export async function refreshPayment(token: string) {
  const order = await findOrder(token);
  if (!order) redirect("/");
  if (order.payments[0]?.status === "PENDING") await syncPayment(order.payments[0].id);
  const current = await prisma.order.findUniqueOrThrow({ where: { id: order.id }, select: { status: true } });
  if (current.status === "COMPLETED") redirect(`/access/${token}`);
  revalidatePath(`/pay/${token}`);
}

// Nouvel essai, avec le même numéro ou un autre.
export async function retryPayment(token: string, _: FormState, formData: FormData): Promise<FormState> {
  const order = await findOrder(token);
  if (!order) redirect("/");
  if (order.status === "COMPLETED") redirect(`/access/${token}`);
  if (order.store.suspendedAt) return { error: "Cette boutique n'accepte plus de commandes." };
  const mode = paymentMode();
  if (mode === "simulation" || (mode === "sandbox" && !canPayWithTestMoney(await canManageStore(order.storeId)))) {
    return { error: "Le paiement en ligne n'est pas encore ouvert." };
  }
  const phone = String(formData.get("phone") ?? "").slice(0, 30);
  const country = String(formData.get("country") ?? "");
  const provider = methodsFor(country, await getRates(), cardEnabled()).find((m) => m.id === formData.get("provider"))?.id;
  if (!provider) return { values: { phone, country }, error: "Choisissez un moyen de paiement." };
  const result = await startPayment(order.id, { provider, phone, country });
  if (result.url) redirect(result.url);
  revalidatePath(`/pay/${token}`);
  return result.error ? { values: { phone, provider, country }, error: result.error } : {};
}

export async function confirmOtp(token: string, _: FormState, formData: FormData): Promise<FormState> {
  const order = await findOrder(token);
  const otp = String(formData.get("otp") ?? "").replace(/\s/g, "");
  if (!/^\d{4,8}$/.test(otp)) return { error: "Entrez le code reçu (4 à 8 chiffres)." };
  if (!order?.payments[0]) return { error: "Aucun paiement en cours." };
  const result = await submitOtp(order.payments[0].id, otp);
  revalidatePath(`/pay/${token}`);
  return result;
}

// Paiement simulé : uniquement tant qu'aucune clé du prestataire n'est configurée.
export async function simulatePayment(token: string, success: boolean) {
  const order = await findOrder(token);
  if (!order) redirect("/");
  if (order.status === "COMPLETED") redirect(`/access/${token}`);
  if (paymentMode() !== "simulation" || !canPayWithTestMoney(await canManageStore(order.storeId))) {
    throw new Error("Paiement simulé réservé au vendeur pendant la phase de test.");
  }

  if (success) {
    await completeOrder(order.id, `SIM-${randomBytes(4).toString("hex").toUpperCase()}`, { test: true, paid: quote(order.total, order.customer.country ?? "TD", order.paymentProvider, await getRates()).fcfa });
    revalidatePath(`/dashboard/${order.storeId}`, "layout");
    redirect(`/access/${token}`);
  }
  await failOrder(order.id);
  revalidatePath(`/pay/${token}`);
}
