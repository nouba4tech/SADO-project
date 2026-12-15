"use server";

import { revalidatePath } from "next/cache";
import { requireStore } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function setReviewVisible(storeId: string, id: string, approved: boolean) {
  const { store } = await requireStore(storeId);
  await prisma.review.updateMany({ where: { id, product: { storeId } }, data: { approved } });
  revalidatePath(`/dashboard/${storeId}/more/reviews`);
  revalidatePath(`/s/${store.slug}`, "layout");
}
