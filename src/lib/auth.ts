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

// Filtre Prisma : boutiques dont l'utilisateur est propriétaire ou membre de l'équipe.
export function accessibleBy(userId: string) {
  return { OR: [{ ownerId: userId }, { members: { some: { userId } } }] };
}

export async function canManageStore(storeId: string) {
  const user = await getCurrentUser();
  if (!user) return false;
  return (await prisma.store.count({ where: { id: storeId, ...accessibleBy(user.id) } })) > 0;
}

// Vérifie que la boutique existe ET que l'utilisateur connecté en fait partie.
export const requireStore = cache(async (storeId: string) => {
  const user = await requireUser();
  const store = await prisma.store.findFirst({ where: { id: storeId, ...accessibleBy(user.id) } });
  if (!store) notFound();
  return { user, store, isOwner: store.ownerId === user.id };
});

// Argent, paramètres et équipe : réservés au propriétaire.
export async function requireStoreOwner(storeId: string) {
  const access = await requireStore(storeId);
  if (!access.isOwner) notFound();
  return access;
}

// Équipe SADO (rôle ADMIN, attribué avec "npm run make-admin").
export async function requireAdmin() {
  const user = await requireUser();
  if (user.role !== "ADMIN") notFound();
  return user;
}
