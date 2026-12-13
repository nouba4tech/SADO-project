import "server-only";
import { randomBytes } from "node:crypto";
import { getCommissionPercent, splitSale } from "./commission";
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
  customer: { firstName: string; lastName: string; email: string; phone: string; country?: string };
  paymentProvider: string | null;
  source?: string | null;
};

export async function createOrder(input: NewOrder) {
  const commission = await getCommissionPercent();
  const split = splitSale(input.amount, commission);
  const email = input.customer.email.toLowerCase();

  const customer = await prisma.customer.upsert({
    where: { storeId_email: { storeId: input.storeId, email } },
    create: { storeId: input.storeId, ...input.customer, email },
    update: { firstName: input.customer.firstName, lastName: input.customer.lastName, phone: input.customer.phone },
  });

  for (let attempt = 0; ; attempt++) {
    try {
      return await prisma.order.create({
        data: {
          reference: randomReference(),
          accessToken: randomToken(),
          storeId: input.storeId,
          customerId: customer.id,
          status: input.amount === 0 ? "PENDING" : "AWAITING_PAYMENT",
          subtotal: input.amount,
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
export async function completeOrder(orderId: string, paymentRef: string | null) {
  return prisma.$transaction(async (tx) => {
    const updated = await tx.order.updateMany({
      where: { id: orderId, status: { in: ["PENDING", "AWAITING_PAYMENT", "FAILED", "ABANDONED"] } },
      data: { status: "COMPLETED", paidAt: new Date(), paymentRef },
    });
    if (updated.count === 0) return false;

    const order = await tx.order.findUniqueOrThrow({ where: { id: orderId }, include: { items: true } });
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
        },
      });
    }
    return true;
  });
}

export async function failOrder(orderId: string) {
  await prisma.order.updateMany({
    where: { id: orderId, status: { in: ["PENDING", "AWAITING_PAYMENT"] } },
    data: { status: "FAILED" },
  });
}
