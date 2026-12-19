import "server-only";
import { notFound, redirect } from "next/navigation";
import { prisma } from "./prisma";

// Boutique introuvable : si elle a changé d'adresse, on suit le déménagement, sinon page 404.
export async function movedOrNotFound(slug: string, rest = ""): Promise<never> {
  const store = await prisma.store.findFirst({ where: { oldSlugs: { has: slug }, suspendedAt: null }, select: { slug: true } });
  if (store) redirect(`/s/${store.slug}${rest}`);
  notFound();
}
