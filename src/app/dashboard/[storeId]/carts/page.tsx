import type { Metadata } from "next";
import type { OrderStatus, Prisma } from "@prisma/client";
import { Mail, MessageCircle, ShoppingCart } from "lucide-react";
import { ActionButton } from "@/components/action-button";
import { Badge, EmptyState, FilterTabs, PAGE_SIZE, PageHeader, Pagination, pageNumber } from "@/components/dashboard-ui";
import { appUrl } from "@/lib/app-url";
import { requireStore } from "@/lib/auth";
import { emailConfigured } from "@/lib/email";
import { formatDate, formatDateTime, formatFCFA } from "@/lib/format";
import { whatsappLink } from "@/lib/links";
import { prisma } from "@/lib/prisma";
import { sendCartReminder } from "../orders-actions";

export const metadata: Metadata = { title: "Paniers" };

const STATUSES: Record<string, { label: string; badge: string; tone: "amber" | "red" | "gray"; in: OrderStatus[] }> = {
  waiting: { label: "En attente", badge: "En attente", tone: "amber", in: ["PENDING", "AWAITING_PAYMENT"] },
  failed: { label: "Échoués", badge: "Paiement échoué", tone: "red", in: ["FAILED"] },
  abandoned: { label: "Abandonnés", badge: "Abandonné", tone: "gray", in: ["ABANDONED"] },
};

export default async function CartsPage({ params, searchParams }: PageProps<"/dashboard/[storeId]/carts">) {
  const { storeId } = await params;
  const { store } = await requireStore(storeId);
  const sp = await searchParams;
  const filter = typeof sp.status === "string" && Object.hasOwn(STATUSES, sp.status) ? sp.status : "all";
  const page = pageNumber(sp.page);

  const open: Prisma.OrderWhereInput = { storeId, status: { not: "COMPLETED" } };
  const where = filter === "all" ? open : { storeId, status: { in: STATUSES[filter]!.in } };
  const [groups, count, orders] = await Promise.all([
    prisma.order.groupBy({ by: ["status"], where: open, _count: true, _sum: { total: true } }),
    prisma.order.count({ where }),
    prisma.order.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: { customer: true, items: { select: { productName: true } } },
    }),
  ]);
  const total = groups.reduce((sum, g) => sum + g._count, 0);
  const value = groups.reduce((sum, g) => sum + (g._sum.total ?? 0), 0);
  const base = `/dashboard/${storeId}/carts`;

  return (
    <div>
      <PageHeader title="Paniers" description="Les commandes commencées mais pas payées. Un message suffit souvent à les récupérer." />

      {total === 0 ? (
        <EmptyState icon={ShoppingCart} title="Aucun panier en attente" text="Quand un client commence une commande sans la payer, vous la retrouvez ici pour le relancer." />
      ) : (
        <>
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <FilterTabs
              active={filter}
              tabs={[
                { key: "all", label: "Tous", href: base, count: total },
                ...Object.entries(STATUSES).map(([key, s]) => ({
                  key,
                  label: s.label,
                  href: `${base}?status=${key}`,
                  count: groups.filter((g) => s.in.includes(g.status)).reduce((sum, g) => sum + g._count, 0),
                })),
              ]}
            />
            <p className="text-sm text-slate-500">
              À récupérer : <strong className="text-ink">{formatFCFA(value)}</strong>
            </p>
          </div>

          {orders.length === 0 ? (
            <p className="card mt-4 px-6 py-12 text-center text-sm text-slate-500">Aucun panier dans cette catégorie.</p>
          ) : (
            <ul className="card mt-4 divide-y divide-slate-100 overflow-hidden">
              {orders.map((o) => {
                const status = Object.values(STATUSES).find((s) => s.in.includes(o.status))!;
                const names = o.items.map((i) => i.productName).join(", ");
                const text = `Bonjour ${o.customer.firstName}, votre commande « ${names} » chez ${store.name} vous attend. Vous pouvez la terminer ici : ${appUrl()}/pay/${o.accessToken}`;
                return (
                  <li key={o.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-4 text-sm sm:px-5">
                    <span className="min-w-0 flex-1 basis-56">
                      <span className="block truncate font-semibold">{names}</span>
                      <span className="block truncate text-slate-500">
                        {o.customer.firstName} {o.customer.lastName} · {o.customer.phone}
                      </span>
                      <span className="block text-xs text-slate-500">
                        {formatDateTime(o.createdAt)}
                        {o.recoverySentAt && ` · relancé le ${formatDate(o.recoverySentAt)}`}
                      </span>
                    </span>
                    <Badge tone={status.tone}>{status.badge}</Badge>
                    <span className="font-bold">{formatFCFA(o.total)}</span>
                    <span className="flex items-start gap-2">
                      <a href={whatsappLink(o.customer.phone, text)} target="_blank" rel="noopener noreferrer" className="btn-outline px-3 py-2">
                        <MessageCircle size={16} /> WhatsApp
                      </a>
                      {emailConfigured() && (
                        <ActionButton action={sendCartReminder.bind(null, storeId, o.id)} className="btn-outline px-3 py-2">
                          <Mail size={16} /> E-mail
                        </ActionButton>
                      )}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
          <Pagination base={base} params={filter === "all" ? {} : { status: filter }} page={page} total={count} />
        </>
      )}
    </div>
  );
}
