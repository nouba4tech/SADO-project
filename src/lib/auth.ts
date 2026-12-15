import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { prisma } from "./prisma";
import { emailConfigured } from "./email";
import { readSession } from "./session";

// Couche d'accès : toute page ou action protégée passe par ces fonctions.

export const getSession = cache(readSession);

export async function getCurrentUser() {
  return (await getSession())?.user ?? null;
}

// Adresse jamais confirmée : exigé seulement si SADO peut envoyer des e-mails.
export function needsEmailCheck(user: { emailVerifiedAt: Date | null }) {
  return !user.emailVerifiedAt && emailConfigured();
}

export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (needsEmailCheck(user)) redirect("/verify-email");
  return user;
}

const FRESH_MS = 15 * 60 * 1000;

// Actions sensibles (argent, e-mail, double authentification) : le mot de passe doit
// avoir été saisi depuis moins de 15 minutes, sinon on le redemande.
export async function requireFreshAuth(next: string) {
  const user = await requireUser();
  const session = (await getSession())!;
  if (Date.now() - session.confirmedAt.getTime() > FRESH_MS) redirect(`/confirm?next=${encodeURIComponent(next)}`);
  return { user, sessionId: session.id };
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

// Équipe SADO (rôle ADMIN, attribué avec "npm run make-admin"). La double
// authentification est obligatoire pour ces comptes.
export async function requireAdmin() {
  const user = await requireUser();
  if (user.role !== "ADMIN") notFound();
  if (!user.twoFactor) redirect("/dashboard/account?required=2fa");
  return user;
}
