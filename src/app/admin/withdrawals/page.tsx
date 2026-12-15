import { Wallet } from "lucide-react";
import { Badge, EmptyState, FilterTabs, PAGE_SIZE, PageHeader, Pagination, TestBadge, pageNumber } from "@/components/dashboard-ui";
import { requireAdmin } from "@/lib/auth";
import { formatDateTime, formatFCFA } from "@/lib/format";
import { paymentsAreLive, payoutLabel } from "@/lib/payments";
import { prisma } from "@/lib/prisma";
import { WithdrawalForm } from "../forms";

export default async function AdminWithdrawalsPage({ searchParams }: PageProps<"/admin/withdrawals">) {
  await requireAdmin();
  const sp = await searchParams;
  const done = sp.status === "done";
  const page = pageNumber(sp.page);
  const where = done ? { status: { not: "PENDING" as const } } : { status: "PENDING" as const };
  const [count, list] = await Promise.all([
    prisma.withdrawal.count({ where }),
    prisma.withdrawal.findMany({
      where,
      orderBy: { createdAt: done ? "desc" : "asc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: { store: { select: { name: true, slug: true, owner: { select: { name: true, email: true } } } } },
    }),
  ]);

  return (
    <div>
      <PageHeader title="Retraits" description="Envoyez l'argent par Mobile Money, puis marquez le retrait comme versé.">
        <FilterTabs
          active={done ? "done" : "pending"}
          tabs={[
            { key: "pending", label: "À traiter", href: "/admin/withdrawals" },
            { key: "done", label: "Traités", href: "/admin/withdrawals?status=done" },
          ]}
        />
      </PageHeader>
      {list.length === 0 ? (
        <EmptyState icon={Wallet} title={done ? "Aucun retrait traité" : "Aucun retrait à traiter"} text="Les demandes des vendeurs apparaissent ici." />
      ) : (
        <ul className="mt-6 space-y-4">
          {list.map((w) => (
            <li key={w.id} className="card p-5 text-sm">
              <div className="flex flex-wrap items-start gap-x-4 gap-y-2">
                <div className="min-w-0 flex-1 basis-64">
                  <p className="text-xl font-extrabold">{formatFCFA(w.amount)}</p>
                  <p className="mt-1 font-semibold">
                    {payoutLabel(w.provider)} · {w.phone}
                  </p>
                  <p className="text-slate-500">
                    {w.store.name} · {w.store.owner.name} ({w.store.owner.email})
                  </p>
                  <p className="text-xs text-slate-500">
                    Demandé le {formatDateTime(w.createdAt)}
                    {w.processedAt && ` · traité le ${formatDateTime(w.processedAt)}`}
                    {w.note && ` · ${w.note}`}
                  </p>
                </div>
                <TestBadge test={w.test} />
                {done && <Badge tone={w.status === "CONFIRMED" ? "green" : "red"}>{w.status === "CONFIRMED" ? "Versé" : "Refusé"}</Badge>}
              </div>
              {w.test && !done && (
                <p className="mt-3 font-semibold text-amber-800">
                  Argent fictif : n&apos;envoyez rien{paymentsAreLive() ? ", refusez cette demande" : ""}.
                </p>
              )}
              {!done && <WithdrawalForm id={w.id} summary={`${formatFCFA(w.amount)} vers ${w.phone}`} />}
            </li>
          ))}
        </ul>
      )}
      <Pagination base="/admin/withdrawals" params={done ? { status: "done" } : {}} page={page} total={count} />
    </div>
  );
}
