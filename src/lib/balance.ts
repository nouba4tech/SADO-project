import "server-only";
import type { Prisma } from "@prisma/client";
import { countedSales } from "./payments";
import { prisma } from "./prisma";

// Solde d'une boutique, calculé à partir du grand livre (table Transaction).
// - Ventes : montant net positif, retirable à partir de availableAt.
// - Retraits : montant négatif, compté dès la demande (statut PENDING) pour
//   qu'on ne puisse pas demander deux fois le même argent.
// - Les mouvements REJECTED / FAILED ne comptent pas.
// - L'argent fictif du mode test ne compte plus une fois les vrais paiements activés.

export const MIN_WITHDRAWAL = 1000;

type Db = Prisma.TransactionClient | typeof prisma;

export async function getBalance(storeId: string, db: Db = prisma) {
  const now = new Date();
  const ledger = { storeId, ...countedSales() };
  const counted = { ...ledger, status: { in: ["PENDING", "CONFIRMED"] as ("PENDING" | "CONFIRMED")[] } };

  const [matured, others, held, withdrawn, pendingWithdrawals] = await Promise.all([
    db.transaction.aggregate({ where: { ...counted, type: "SALE", OR: [{ availableAt: null }, { availableAt: { lte: now } }] }, _sum: { amount: true } }),
    db.transaction.aggregate({ where: { ...counted, type: { not: "SALE" } }, _sum: { amount: true } }),
    db.transaction.aggregate({ where: { ...counted, type: "SALE", availableAt: { gt: now } }, _sum: { amount: true } }),
    db.transaction.aggregate({ where: { ...ledger, type: "WITHDRAWAL", status: "CONFIRMED" }, _sum: { amount: true } }),
    db.transaction.aggregate({ where: { ...ledger, type: "WITHDRAWAL", status: "PENDING" }, _sum: { amount: true } }),
  ]);

  return {
    available: Math.max(0, (matured._sum.amount ?? 0) + (others._sum.amount ?? 0)),
    pending: held._sum.amount ?? 0,
    withdrawn: Math.abs(withdrawn._sum.amount ?? 0),
    withdrawing: Math.abs(pendingWithdrawals._sum.amount ?? 0),
  };
}
