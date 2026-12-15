import type { Metadata } from "next";
import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { Download, ReceiptText } from "lucide-react";
import { EmptyState, PAGE_SIZE, PageHeader, Pagination, SearchBox, TestBadge, pageNumber, searchText } from "@/components/dashboard-ui";
import { requireStore } from "@/lib/auth";
import { formatDateTime, formatFCFA, formatNumber } from "@/lib/format";
import { countedSales, paymentMethodLabel } from "@/lib/payments";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Ventes" };

export default async function SalesPage({ params, searchParams }: PageProps<"/dashboard/[storeId]/sales">) {
  const { storeId } = await params;
  await requireStore(storeId);
  const sp = await searchParams;
  const q = searchText(sp.q);
  const page = pageNumber(sp.page);
  const contains = { contains: q, mode: "insensitive" as const };

  const all: Prisma.OrderWhereInput = { storeId, status: "COMPLETED" };
  const where: Prisma.OrderWhereInput = {
    ...all,
    ...(q && {
      OR: [
        { reference: contains },
        { customer: { OR: [{ firstName: contains }, { lastName: contains }, { email: contains }, { phone: contains }] } },
        { items: { some: { productName: contains } } },
      ],
    }),
  };
  const [totals, count, orders] = await Promise.all([
    prisma.order.aggregate({ where: { ...all, ...countedSales() }, _count: true, _sum: { total: true, fees: true, sellerAmount: true } }),
    prisma.order.count({ where }),
    prisma.order.findMany({
      where,
      orderBy: { paidAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: { customer: { select: { firstName: true, lastName: true, phone: true } }, items: { select: { productName: true } } },
    }),
  ]);
  const base = `/dashboard/${storeId}/sales`;

  return (
    <div>
      <PageHeader title="Ventes" description="Toutes vos commandes payées ou gratuites.">
        <a href={`/dashboard/${storeId}/export/sales`} className="btn-outline">
          <Download size={16} /> Exporter (CSV)
        </a>
      </PageHeader>

      <dl className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {[
          ["Ventes", formatNumber(totals._count)],
          ["Payé par les clients", formatFCFA(totals._sum.total ?? 0)],
          ["Commission SADO", formatFCFA(totals._sum.fees ?? 0)],
          ["Vous recevez", formatFCFA(totals._sum.sellerAmount ?? 0)],
        ].map(([label, value]) => (
          <div key={label} className="card p-4 sm:p-5">
            <dt className="text-sm font-semibold text-slate-600">{label}</dt>
            <dd className="mt-2 text-lg font-extrabold tracking-tight sm:text-xl">{value}</dd>
          </div>
        ))}
      </dl>

      {count === 0 && !q ? (
        <EmptyState icon={ReceiptText} title="Aucune vente pour le moment" text="Partagez le lien de votre boutique sur WhatsApp, Facebook ou TikTok : chaque vente apparaîtra ici." />
      ) : (
        <>
          <div className="mt-6 flex justify-end">
            <SearchBox q={q} placeholder="Référence, client, produit" />
          </div>
          {orders.length === 0 ? (
            <p className="card mt-4 px-6 py-12 text-center text-sm text-slate-500">Aucune vente ne correspond à votre recherche.</p>
          ) : (
            <ul className="card mt-4 divide-y divide-slate-100 overflow-hidden">
              {orders.map((o) => (
                <li key={o.id}>
                  <Link href={`${base}/${o.id}`} className="flex items-center gap-4 px-4 py-3.5 text-sm transition hover:bg-slate-50 sm:px-5">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{o.items.map((i) => i.productName).join(", ")}</span>
                      <span className="block truncate text-slate-500">
                        {o.customer.firstName} {o.customer.lastName} · {o.customer.phone}
                      </span>
                    </span>
                    <TestBadge test={o.test} />
                    <span className="hidden text-right text-xs text-slate-500 md:block">
                      <span className="block">{o.paidAt && formatDateTime(o.paidAt)}</span>
                      <span className="block">{o.total > 0 ? paymentMethodLabel(o.paymentProvider) : "Sans paiement"}</span>
                    </span>
                    <span className="w-28 text-right">
                      <span className="block font-bold text-emerald-600">{o.total > 0 ? `+${formatFCFA(o.sellerAmount)}` : "Gratuit"}</span>
                      {o.total > 0 && <span className="block text-xs text-slate-500">sur {formatFCFA(o.total)}</span>}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <Pagination base={base} params={q ? { q } : {}} page={page} total={count} />
        </>
      )}
    </div>
  );
}
