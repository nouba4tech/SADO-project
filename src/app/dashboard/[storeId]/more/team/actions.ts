"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireStoreOwner } from "@/lib/auth";
import type { FormState } from "@/lib/forms";
import { prisma } from "@/lib/prisma";

export async function addMember(storeId: string, _: FormState, formData: FormData): Promise<FormState> {
  const { user } = await requireStoreOwner(storeId);
  const raw = String(formData.get("email") ?? "");
  const fail = (message: string): FormState => ({ values: { email: raw }, fieldErrors: { email: message } });

  const email = z.string().trim().toLowerCase().email().safeParse(raw);
  if (!email.success) return fail("Adresse e-mail invalide.");
  const member = await prisma.user.findUnique({ where: { email: email.data }, select: { id: true, name: true } });
  if (!member) return fail("Aucun compte SADO avec cette adresse. Demandez à la personne de s'inscrire d'abord.");
  if (member.id === user.id) return fail("Vous êtes déjà propriétaire de cette boutique.");
  if ((await prisma.storeMember.count({ where: { storeId } })) >= 10) return fail("10 membres maximum par boutique.");

  await prisma.storeMember.upsert({
    where: { storeId_userId: { storeId, userId: member.id } },
    create: { storeId, userId: member.id },
    update: {},
  });
  revalidatePath(`/dashboard/${storeId}/more/team`);
  return { success: `${member.name} peut maintenant gérer la boutique.` };
}

export async function removeMember(storeId: string, id: string) {
  await requireStoreOwner(storeId);
  await prisma.storeMember.deleteMany({ where: { id, storeId } });
  revalidatePath(`/dashboard/${storeId}/more/team`);
}
