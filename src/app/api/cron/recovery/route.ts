import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { loadOrder, sendOrderWebhooks, sendRecoveryEmail } from "@/lib/notifications";
import { emailConfigured } from "@/lib/email";
import { ensureWebhook, syncPayment } from "@/lib/gateway";
import { getRates } from "@/lib/fx";
import { payMerchant } from "@/lib/merchant";
import { dailyKycRound } from "@/lib/kyc-review";
import { prisma } from "@/lib/prisma";
import { retryWithdrawals } from "@/lib/withdrawals";

// Tâche quotidienne (vercel.json) : classe les commandes non payées en paniers
// abandonnés, puis envoie un seul e-mail de relance par commande. Rattrape aussi les
// paiements et les versements dont la confirmation ne serait pas arrivée.

export const maxDuration = 60;

const HOUR = 60 * 60 * 1000;
const BATCH = 50;

function authorized(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export async function GET(request: Request) {
  if (!authorized(request)) return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  const now = Date.now();

  await ensureWebhook();
  await getRates();
  const payments = await prisma.payment.findMany({ where: { status: "PENDING" }, orderBy: { createdAt: "asc" }, take: BATCH, select: { id: true } });
  for (const { id } of payments) await syncPayment(id).catch((error) => console.error("Paiement", id, error));
  await retryWithdrawals({}, BATCH);
  // Après les vendeurs : leur argent passe toujours en premier.
  await payMerchant().catch((error) => console.error("Versement de la commission", error instanceof Error ? error.name : "erreur"));
  // Identités : analyses manquées relancées, résumé de la journée à l'équipe.
  await dailyKycRound().catch((error) => console.error("Identités", error instanceof Error ? error.message : "erreur"));

  const stale = await prisma.order.findMany({
    where: { status: { in: ["PENDING", "AWAITING_PAYMENT"] }, createdAt: { lt: new Date(now - 12 * HOUR) }, payments: { none: { status: "PENDING" } } },
    select: { id: true },
    orderBy: { createdAt: "asc" },
    take: BATCH,
  });
  let abandoned = 0;
  for (const { id } of stale) {
    const updated = await prisma.order.updateMany({
      where: { id, status: { in: ["PENDING", "AWAITING_PAYMENT"] } },
      data: { status: "ABANDONED" },
    });
    if (updated.count === 0) continue; // payée entre-temps
    abandoned++;
    const order = await loadOrder(id);
    if (order) await sendOrderWebhooks(order, "cart.abandoned");
  }

  let emails = 0;
  if (emailConfigured()) {
    const candidates = await prisma.order.findMany({
      where: {
        status: { in: ["FAILED", "ABANDONED"] },
        recoverySentAt: null,
        createdAt: { gt: new Date(now - 7 * 24 * HOUR), lt: new Date(now - HOUR) },
        total: { gt: 0 },
        store: { recoveryEmails: true },
      },
      select: { id: true },
      orderBy: { createdAt: "asc" },
      take: BATCH,
    });
    for (const { id } of candidates) {
      // Réservé avant l'envoi : jamais deux relances pour la même commande.
      const claimed = await prisma.order.updateMany({ where: { id, recoverySentAt: null }, data: { recoverySentAt: new Date() } });
      const order = claimed.count ? await loadOrder(id) : null;
      if (!order) continue;
      // Pas de relance si le client a déjà acheté ce produit, ou a été relancé depuis peu par la boutique.
      const skip = await prisma.order.count({
        where: {
          customerId: order.customerId,
          id: { not: id },
          OR: [
            { status: "COMPLETED", items: { some: { productId: { in: order.items.map((i) => i.productId) } } } },
            { recoverySentAt: { gt: new Date(now - 24 * HOUR) } },
          ],
        },
      });
      if (skip === 0 && (await sendRecoveryEmail(order))) emails++;
    }
  }

  // Ménage : rien n'est gardé plus longtemps que ce qu'annonce la politique de confidentialité.
  const expired = { lt: new Date(now) };
  const daysAgo = (days: number) => ({ lt: new Date(now - days * 24 * HOUR) });
  await prisma.session.deleteMany({ where: { expiresAt: expired } });
  await prisma.authCode.deleteMany({ where: { expiresAt: expired } });
  await prisma.rateLimit.deleteMany({ where: { resetAt: expired } });
  await prisma.securityEvent.deleteMany({ where: { createdAt: daysAgo(365) } });
  await prisma.kycFile.deleteMany({ where: { kyc: { status: "REJECTED", reviewedAt: daysAgo(30) } } });
  await prisma.pageView.deleteMany({ where: { createdAt: daysAgo(760) } });
  return NextResponse.json({ abandoned, emails });
}
