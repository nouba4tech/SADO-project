import { requireStore } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import { paymentMethodLabel } from "@/lib/payments";
import { prisma } from "@/lib/prisma";
import { countryName } from "@/lib/visits";

// Exports CSV, lisibles directement par Excel en français (séparateur « ; », BOM UTF-8).

type Cell = string | number | null | undefined;

function cell(value: Cell) {
  if (typeof value === "number") return String(value);
  let text = value ?? "";
  // Une valeur saisie par un client ne doit jamais être exécutée comme formule par le tableur.
  if (/^[=+\-@\t\r]/.test(text) && !/^\+?\d+$/.test(text)) text = `'${text}`;
  return /[";\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

const STATUS: Record<string, string> = { PENDING: "En cours", CONFIRMED: "Confirmé", REJECTED: "Refusé", FAILED: "Échoué" };
const TYPE: Record<string, string> = { SALE: "Vente", WITHDRAWAL: "Retrait", REFUND: "Remboursement", ADJUSTMENT: "Ajustement" };

async function sales(storeId: string): Promise<Cell[][]> {
  const orders = await prisma.order.findMany({
    where: { storeId, status: "COMPLETED" },
    orderBy: { paidAt: "desc" },
    include: { customer: true, items: { select: { productName: true } }, promotion: { select: { code: true } } },
  });
  return [
    ["Référence", "Date", "Produit", "Prénom", "Nom", "E-mail", "Téléphone", "Pays", "Paiement", "Source", "Code promo", "Prix", "Réduction", "Payé", "Commission", "Net vendeur", "Test"],
    ...orders.map((o) => [
      o.reference, o.paidAt && formatDateTime(o.paidAt), o.items.map((i) => i.productName).join(", "),
      o.customer.firstName, o.customer.lastName, o.customer.email, o.customer.phone, countryName(o.customer.country),
      o.total > 0 ? paymentMethodLabel(o.paymentProvider) : "Gratuit", o.source, o.promotion?.code,
      o.subtotal, o.discount, o.total, o.fees, o.sellerAmount, o.test ? "oui" : "non",
    ]),
  ];
}

async function customers(storeId: string): Promise<Cell[][]> {
  const list = await prisma.customer.findMany({
    where: { storeId },
    orderBy: { createdAt: "desc" },
    include: { orders: { where: { status: "COMPLETED" }, select: { total: true } } },
  });
  return [
    ["Prénom", "Nom", "E-mail", "Téléphone", "Pays", "Client depuis", "Achats", "Total payé"],
    ...list.map((c) => [
      c.firstName, c.lastName, c.email, c.phone, countryName(c.country), formatDateTime(c.createdAt),
      c.orders.length, c.orders.reduce((sum, o) => sum + o.total, 0),
    ]),
  ];
}

async function transactions(storeId: string): Promise<Cell[][]> {
  const list = await prisma.transaction.findMany({ where: { storeId }, orderBy: { createdAt: "desc" } });
  return [
    ["Date", "Type", "Description", "Montant", "Statut", "Retirable à partir du", "Test"],
    ...list.map((t) => [
      formatDateTime(t.createdAt), TYPE[t.type], t.description, t.amount, STATUS[t.status],
      t.availableAt && formatDateTime(t.availableAt), t.test ? "oui" : "non",
    ]),
  ];
}

const EXPORTS = {
  sales: { file: "ventes", rows: sales, ownerOnly: false },
  customers: { file: "clients", rows: customers, ownerOnly: false },
  transactions: { file: "transactions", rows: transactions, ownerOnly: true },
};

export async function GET(_request: Request, ctx: RouteContext<"/dashboard/[storeId]/export/[type]">) {
  const { storeId, type } = await ctx.params;
  const { store, isOwner } = await requireStore(storeId);
  const config = Object.hasOwn(EXPORTS, type) ? EXPORTS[type as keyof typeof EXPORTS] : null;
  if (!config || (config.ownerOnly && !isOwner)) return new Response("Introuvable", { status: 404 });

  const csv = (await config.rows(storeId)).map((row) => row.map(cell).join(";")).join("\r\n");
  return new Response(`﻿${csv}`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${config.file}-${store.slug}-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
