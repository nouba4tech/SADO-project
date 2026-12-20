import "server-only";
import { randomBytes } from "node:crypto";
import { after } from "next/server";
import { getCommissionPercent, splitSale } from "./commission";
import { notifyOrderCompleted, notifyOrderFailed } from "./notifications";
import { prisma } from "./prisma";

// Une vente devient retirable après ce délai (litiges, remboursements).
export const SALE_HOLD_DAYS = 3;

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // sans 0/O ni 1/I

function randomReference() {
  const bytes = randomBytes(8);
  return "SADO-" + Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join("");
}

// Jeton secret du lien d'accès de l'acheteur : impossible à deviner.
function randomToken() {
  return randomBytes(24).toString("base64url");
}

type NewOrder = {
  storeId: string;
  product: { id: string; name: string };
  amount: number;
  // Réduction déjà calculée (code promo), à retirer du montant.
  discount?: number;
  promotionId?: string | null;
  customer: { firstName: string; lastName: string; email: string; phone: string; country?: string };
  paymentProvider: string | null;
  source?: string | null;
};

export async function createOrder(input: NewOrder) {
  const commission = await getCommissionPercent();
  const discount = input.discount ?? 0;
  const split = splitSale(input.amount - discount, commission);
  const email = input.customer.email.toLowerCase();

  const customer = await prisma.customer.upsert({
    where: { storeId_email: { storeId: input.storeId, email } },
    create: { storeId: input.storeId, ...input.customer, email },
    update: { firstName: input.customer.firstName, lastName: input.customer.lastName, phone: input.customer.phone, country: input.customer.country },
  });

  for (let attempt = 0; ; attempt++) {
    try {
      return await prisma.order.create({
        data: {
          reference: randomReference(),
          accessToken: randomToken(),
          storeId: input.storeId,
          customerId: customer.id,
          status: split.total === 0 ? "PENDING" : "AWAITING_PAYMENT",
          subtotal: input.amount,
          discount,
          promotionId: input.promotionId ?? null,
          total: split.total,
          fees: split.fees,
          sellerAmount: split.sellerAmount,
          paymentProvider: input.paymentProvider,
          source: input.source ?? null,
          items: { create: { productId: input.product.id, productName: input.product.name, unitPrice: input.amount } },
        },
      });
    } catch (error) {
      // Collision (très improbable) sur la référence : on retente.
      if (attempt < 3 && (error as { code?: string }).code === "P2002") continue;
      throw error;
    }
  }
}

// Valide une commande payée. Idempotent : un second appel ne fait rien,
// ce qui protège contre les doubles validations (double clic, webhook rejoué).
// test : paiement simulé, dont l'argent est fictif. paid : somme débitée à l'acheteur, frais compris.
export async function completeOrder(orderId: string, paymentRef: string | null, { test = false, paid = 0 } = {}) {
  const completed = await prisma.$transaction(async (tx) => {
    const updated = await tx.order.updateMany({
      where: { id: orderId, status: { in: ["PENDING", "AWAITING_PAYMENT", "FAILED", "ABANDONED"] } },
      data: { status: "COMPLETED", paidAt: new Date(), paymentRef, test },
    });
    if (updated.count === 0) return false;

    const order = await tx.order.findUniqueOrThrow({ where: { id: orderId }, include: { items: true } });
    if (order.promotionId) {
      await tx.promotion.update({ where: { id: order.promotionId }, data: { uses: { increment: 1 } } });
    }
    if (paid > order.total) {
      await tx.order.update({ where: { id: orderId }, data: { paymentFee: paid - order.total } });
    }
    if (order.total > 0) {
      const availableAt = new Date(Date.now() + SALE_HOLD_DAYS * 24 * 60 * 60 * 1000);
      await tx.transaction.create({
        data: {
          storeId: order.storeId,
          orderId: order.id,
          type: "SALE",
          status: "CONFIRMED",
          amount: order.sellerAmount,
          description: `Vente ${order.reference} : ${order.items.map((i) => i.productName).join(", ")}`,
          availableAt,
          test,
        },
      });
    }
    return true;
  });
  if (completed) after(() => notifyOrderCompleted(orderId));
  return completed;
}

export async function failOrder(orderId: string) {
  const updated = await prisma.order.updateMany({
    where: { id: orderId, status: { in: ["PENDING", "AWAITING_PAYMENT", "ABANDONED"] } },
    data: { status: "FAILED" },
  });
  if (updated.count > 0) after(() => notifyOrderFailed(orderId));
}
