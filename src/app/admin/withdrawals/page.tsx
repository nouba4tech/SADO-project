import { RefreshCw, Wallet } from "lucide-react";
import { ActionButton } from "@/components/action-button";
import { Badge, EmptyState, FilterTabs, PAGE_SIZE, PageHeader, Pagination, TestBadge, pageNumber } from "@/components/dashboard-ui";
import { requireAdmin } from "@/lib/auth";
import { formatDateTime, formatFCFA, formatMoney } from "@/lib/format";
import { paymentMethodLabel } from "@/lib/payments";
import { prisma } from "@/lib/prisma";
import { retryWithdrawal } from "../actions";

export default async function AdminWithdrawalsPage({ searchParams }: PageProps<"/admin/withdrawals">) {
  await requireAdmin();
  const sp = await searchParams;
  const pending = sp.status === "pending";
  const page = pageNumber(sp.page);
  const where = pending ? { status: "PENDING" as const } : {};
  const [count, list] = await Promise.all([
    prisma.withdrawal.count({ where }),
    prisma.withdrawal.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: { store: { select: { name: true, owner: { select: { name: true, email: true } } } } },
    }),
  ]);

  return (
    <div>
      <PageHeader title="Retraits" description="Les versements partent automatiquement. Un versement bloqué est réessayé tout seul.">
        <FilterTabs
          active={pending ? "pending" : "all"}
          tabs={[
            { key: "all", label: "Tous", href: "/admin/withdrawals" },
            { key: "pending", label: "En cours", href: "/admin/withdrawals?status=pending" },
          ]}
        />
      </PageHeader>
      {list.length === 0 ? (
        <EmptyState icon={Wallet} title="Aucun retrait" text="Les retraits des vendeurs apparaissent ici." />
      ) : (
        <ul className="card mt-6 divide-y divide-slate-100 overflow-hidden text-sm">
          {list.map((w) => (
            <li key={w.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4">
              <div className="min-w-0 flex-1 basis-64">
                <p className="font-bold">
                  {formatFCFA(w.amount)}
                  {w.sent !== w.amount && ` (${formatMoney(w.sent, w.currency)})`} · {paymentMethodLabel(w.provider)} {w.phone}
                </p>
                <p className="text-slate-500">
                  {w.store.name} · {w.store.owner.name} ({w.store.owner.email})
                </p>
                <p className="text-xs text-slate-500">
                  {formatDateTime(w.createdAt)}
                  {w.note && ` · ${w.note}`}
                </p>
                {w.status === "PENDING" && w.lastError && <p className="mt-1 text-xs font-semibold text-flame">{w.lastError}</p>}
              </div>
              <TestBadge test={w.test} />
              <Badge tone={w.status === "CONFIRMED" ? "green" : w.status === "PENDING" ? "amber" : "red"}>
                {w.status === "CONFIRMED" ? "Versé" : w.status === "PENDING" ? "En cours" : "Refusé"}
              </Badge>
              {w.status === "PENDING" && (
                <ActionButton action={retryWithdrawal.bind(null, w.id)} className="btn-outline px-3 py-2">
                  <RefreshCw size={16} /> Réessayer
                </ActionButton>
              )}
            </li>
          ))}
        </ul>
      )}
      <Pagination base="/admin/withdrawals" params={pending ? { status: "pending" } : {}} page={page} total={count} />
    </div>
  );
}
