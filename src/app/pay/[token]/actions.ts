"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { canManageStore } from "@/lib/auth";
import { completeOrder, failOrder } from "@/lib/orders";
import { canSimulatePayment } from "@/lib/payments";
import { prisma } from "@/lib/prisma";

// Paiement simulé : remplacé en phase 6 par la confirmation de l'agrégateur.
export async function simulatePayment(token: string, success: boolean) {
  const order = await prisma.order.findUnique({
    where: { accessToken: token },
    select: { id: true, status: true, storeId: true },
  });
  if (!order) redirect("/");
  if (order.status === "COMPLETED") redirect(`/access/${token}`);

  if (!canSimulatePayment(await canManageStore(order.storeId))) {
    throw new Error("Paiement simulé réservé au vendeur pendant la phase de test.");
  }

  if (success) {
    await completeOrder(order.id, `SIM-${randomBytes(4).toString("hex").toUpperCase()}`, { test: true });
    revalidatePath(`/dashboard/${order.storeId}`, "layout");
    redirect(`/access/${token}`);
  }
  await failOrder(order.id);
  revalidatePath(`/pay/${token}`);
}
