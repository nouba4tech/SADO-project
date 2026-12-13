import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { prisma } from "./prisma";
import { readSessionUserId } from "./session";

// Couche d'accès : toute page ou action protégée passe par ces fonctions.

export const getCurrentUser = cache(async () => {
  const userId = await readSessionUserId();
  if (!userId) return null;
  return prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, name: true, email: true, role: true },
  });
});

export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

// Vérifie que la boutique existe ET appartient à l'utilisateur connecté.
export const requireStore = cache(async (storeId: string) => {
  const user = await requireUser();
  const store = await prisma.store.findFirst({ where: { id: storeId, ownerId: user.id } });
  if (!store) notFound();
  return { user, store };
});
