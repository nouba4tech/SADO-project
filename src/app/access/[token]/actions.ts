"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { issuesToFields, type FormState } from "@/lib/forms";
import { prisma } from "@/lib/prisma";
import { TOO_MANY, allow } from "@/lib/rate-limit";

const schema = z.object({
  rating: z.coerce.number("Choisissez une note.").int().min(1, "Choisissez une note.").max(5),
  comment: z.string().trim().max(1000, "1 000 caractères maximum."),
});

// Avis d'un acheteur : réservé aux commandes payées, un seul par produit (modifiable).
export async function saveReview(token: string, productId: string, _: FormState, formData: FormData): Promise<FormState> {
  const order = await prisma.order.findFirst({
    where: { accessToken: token, status: "COMPLETED", store: { showReviews: true }, items: { some: { productId } } },
    select: { customerId: true, customer: { select: { firstName: true, lastName: true } }, store: { select: { slug: true } } },
  });
  if (!order) return { error: "Vous ne pouvez pas noter ce produit." };
  if (!(await allow("review", String(token), 10, 60 * 60))) return { error: TOO_MANY };

  const parsed = schema.safeParse({ rating: formData.get("rating") ?? 0, comment: String(formData.get("comment") ?? "") });
  if (!parsed.success) return { fieldErrors: issuesToFields(parsed.error) };

  const { customerId, customer } = order;
  const data = { rating: parsed.data.rating, comment: parsed.data.comment || null };
  // Seule l'initiale du nom est publiée. Un avis masqué par le vendeur le reste après modification.
  const authorName = `${customer.firstName} ${customer.lastName.slice(0, 1).toUpperCase()}.`;
  await prisma.review.upsert({
    where: { productId_customerId: { productId, customerId } },
    create: { productId, customerId, authorName, ...data },
    update: data,
  });
  revalidatePath(`/access/${token}`);
  revalidatePath(`/s/${order.store.slug}`, "layout");
  return { success: "Merci pour votre avis !" };
}
