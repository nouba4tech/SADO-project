"use server";

import { revalidatePath } from "next/cache";
import { requireStore } from "@/lib/auth";
import { loadOrder, sendAccessEmail, sendRecoveryEmail } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";
import { TOO_MANY, allow } from "@/lib/rate-limit";

type Result = { error?: string; success?: string };

export async function resendAccessEmail(storeId: string, orderId: string): Promise<Result> {
  await requireStore(storeId);
  const order = await loadOrder(orderId);
  if (!order || order.storeId !== storeId || order.status !== "COMPLETED") return { error: "Vente introuvable." };
  if (!(await allow("access-email", orderId, 3, 60 * 60))) return { error: TOO_MANY };
  return (await sendAccessEmail(order)) ? { success: "E-mail envoyé." } : { error: "L'e-mail n'a pas pu être envoyé." };
}

export async function sendCartReminder(storeId: string, orderId: string): Promise<Result> {
  await requireStore(storeId);
  const order = await loadOrder(orderId);
  if (!order || order.storeId !== storeId || order.status === "COMPLETED") return { error: "Panier introuvable." };

  // Une relance par jour au maximum, pour ne pas harceler le client.
  const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const claimed = await prisma.order.updateMany({
    where: { id: orderId, OR: [{ recoverySentAt: null }, { recoverySentAt: { lt: dayAgo } }] },
    data: { recoverySentAt: new Date() },
  });
  if (claimed.count === 0) return { error: "Ce client a déjà été relancé aujourd'hui." };
  if (!(await sendRecoveryEmail(order))) {
    await prisma.order.update({ where: { id: orderId }, data: { recoverySentAt: order.recoverySentAt } });
    return { error: "L'e-mail n'a pas pu être envoyé." };
  }
  revalidatePath(`/dashboard/${storeId}/carts`);
  return { success: "Relance envoyée." };
}
