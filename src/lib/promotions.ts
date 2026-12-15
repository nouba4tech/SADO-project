import "server-only";
import { prisma } from "./prisma";

// Codes promo : valables sur les produits à prix fixe uniquement.

const MIN_PAYMENT = 100; // plus petit paiement possible en Mobile Money

type Priced = { id: string; storeId: string; pricingType: string; price: number };

export function normalizeCode(value: string) {
  return value.trim().toUpperCase().replace(/\s+/g, "");
}

export function discountFor(price: number, promo: { type: "PERCENT" | "FIXED"; value: number }) {
  const raw = promo.type === "PERCENT" ? Math.round((price * promo.value) / 100) : promo.value;
  const total = Math.max(0, price - raw);
  // Entre 1 et 99 FCFA le paiement est impossible : on facture le minimum.
  return price - (total > 0 && total < MIN_PAYMENT ? Math.min(price, MIN_PAYMENT) : total);
}

export async function findPromotion(product: Priced, rawCode: string) {
  const code = normalizeCode(rawCode);
  if (!code) return { error: "Entrez un code promo." } as const;
  if (product.pricingType !== "FIXED") return { error: "Aucun code promo possible sur ce produit." } as const;

  const promo = await prisma.promotion.findUnique({ where: { storeId_code: { storeId: product.storeId, code } } });
  const now = new Date();
  if (!promo || !promo.active || (promo.productId && promo.productId !== product.id) || (promo.startsAt && promo.startsAt > now)) {
    return { error: "Ce code n'est pas valable pour ce produit." } as const;
  }
  if (promo.endsAt && promo.endsAt < now) return { error: "Ce code a expiré." } as const;
  if (promo.maxUses !== null && promo.uses >= promo.maxUses) return { error: "Ce code a atteint sa limite d'utilisation." } as const;

  return { promo: { id: promo.id, code: promo.code }, discount: discountFor(product.price, promo) } as const;
}
