"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { completeOrder, failOrder } from "@/lib/orders";
import { simulationIsPublic } from "@/lib/payments";
import { prisma } from "@/lib/prisma";

// Paiement simulé : remplacé en phase 6 par la confirmation de l'agrégateur.
export async function simulatePayment(token: string, success: boolean) {
  const order = await prisma.order.findUnique({
    where: { accessToken: token },
    select: { id: true, status: true, storeId: true, store: { select: { ownerId: true } } },
  });
  if (!order) redirect("/");
  if (order.status === "COMPLETED") redirect(`/access/${token}`);

  const user = await getCurrentUser();
  if (!simulationIsPublic() && user?.id !== order.store.ownerId) {
    throw new Error("Paiement simulé réservé au vendeur pendant la phase de test.");
  }

  if (success) {
    await completeOrder(order.id, `SIM-${randomBytes(4).toString("hex").toUpperCase()}`);
    revalidatePath(`/dashboard/${order.storeId}`);
    redirect(`/access/${token}`);
  }
  await failOrder(order.id);
  revalidatePath(`/pay/${token}`);
}
