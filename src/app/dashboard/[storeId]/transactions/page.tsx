import type { Metadata } from "next";
import Link from "next/link";
import { Download, FlaskConical, Wallet } from "lucide-react";
import { Badge, EmptyState, PAGE_SIZE, PageHeader, Pagination, TestBadge, pageNumber } from "@/components/dashboard-ui";
import { requireStoreOwner } from "@/lib/auth";
import { MIN_WITHDRAWAL, getBalance } from "@/lib/balance";
import { formatDate, formatDateTime, formatFCFA } from "@/lib/format";
import { countryName } from "@/lib/visits";
import { SALE_HOLD_DAYS } from "@/lib/orders";
import { paymentMethodLabel, paymentsAreLive } from "@/lib/payments";
import { prisma } from "@/lib/prisma";
import { after } from "next/server";
import { retryWithdrawals } from "@/lib/withdrawals";
import { WithdrawForm } from "./forms";

export const metadata: Metadata = { title: "Transactions" };

export default async function TransactionsPage({ params, searchParams }: PageProps<"/dashboard/[storeId]/transactions">) {
  const { storeId } = await params;
  const { user } = await requireStoreOwner(storeId);
  const page = pageNumber((await searchParams).page);
  // Rattrape un versement dont la confirmation ne serait pas arrivée.
  after(() => retryWithdrawals({ storeId }, 5));

  const [kyc, balance, payout, count, rows] = await Promise.all([
    prisma.kyc.findUnique({ where: { userId: user.id }, select: { status: true } }),
    getBalance(storeId),
    prisma.payoutMethod.findUnique({ where: { storeId } }),
    prisma.transaction.count({ where: { storeId } }),
    prisma.transaction.findMany({
      where: { storeId },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: { withdrawal: { select: { note: true } } },
    }),
  ]);
  const now = new Date();

  return (
    <div>
      <PageHeader title="Transactions">
        <a href={`/dashboard/${storeId}/export/transactions`} className="btn-outline">
          <Download size={16} /> Exporter (CSV)
        </a>
      </PageHeader>

      {!paymentsAreLive() && (
        <p className="mt-6 flex items-start gap-2 rounded-xl bg-sun-50 px-4 py-3 text-sm font-medium text-amber-800">
          <FlaskConical size={16} className="mt-0.5 shrink-0" />
          Mode test : ces montants sont fictifs.
        </p>
      )}

      <dl className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {[
          { label: "Disponible", value: balance.available, hint: "" },
          { label: "En attente", value: balance.pending, hint: `Disponible ${SALE_HOLD_DAYS} jours après la vente` },
          { label: "Retraits en cours", value: balance.withdrawing, hint: "" },
          { label: "Déjà retiré", value: balance.withdrawn, hint: "" },
        ].map((s, i) => (
          <div key={s.label} className={i === 0 ? "rounded-2xl bg-brand p-4 text-white sm:p-5" : "card p-4 sm:p-5"}>
            <dt className={`text-sm font-semibold ${i === 0 ? "text-white" : "text-slate-600"}`}>{s.label}</dt>
            <dd className="mt-2 text-lg font-extrabold tracking-tight sm:text-2xl">{formatFCFA(s.value)}</dd>
            {s.hint && <dd className="mt-1 text-xs text-slate-500">{s.hint}</dd>}
          </div>
        ))}
      </dl>

      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <section className="card p-6">
          <h2 className="mb-4 text-lg font-bold">Retirer mes gains</h2>
          {kyc?.status !== "APPROVED" ? (
            <div className="space-y-4 text-sm text-slate-600">
              <p>{kyc?.status === "PENDING" ? "Vérification de votre identité en cours. Vous recevrez un e-mail." : "Vérifiez votre identité pour pouvoir retirer."}</p>
              {kyc?.status !== "PENDING" && (
                <Link href={`/dashboard/${storeId}/settings?tab=retrait`} className="btn-primary">
                  Vérifier mon identité
                </Link>
              )}
            </div>
          ) : payout ? (
            <WithdrawForm storeId={storeId} min={formatFCFA(MIN_WITHDRAWAL)} />
          ) : (
            <p className="text-sm text-slate-500">Ajoutez d&apos;abord votre numéro.</p>
          )}
        </section>
        <section className="card p-6">
          <h2 className="mb-4 text-lg font-bold">Compte de retrait</h2>
          {payout ? (
            <p className="rounded-xl bg-slate-50 px-4 py-3 text-sm">
              <span className="block font-bold">{paymentMethodLabel(payout.provider)} · {countryName(payout.country)}</span>
              <span className="text-slate-600">{payout.phone}</span>
            </p>
          ) : (
            <p className="text-sm text-slate-500">Aucun numéro.</p>
          )}
          <Link href={`/dashboard/${storeId}/settings?tab=retrait`} className={`${payout ? "btn-outline" : "btn-primary"} mt-4`}>
            {payout ? "Modifier" : "Ajouter mon numéro"}
          </Link>
        </section>
      </div>

      {count === 0 ? (
        <EmptyState icon={Wallet} title="Aucun mouvement" />
      ) : (
        <section className="mt-6">
          <h2 className="text-lg font-bold">Historique</h2>
          <ul className="card mt-4 divide-y divide-slate-100 overflow-hidden">
            {rows.map((t) => {
              const refused = t.status === "REJECTED" || t.status === "FAILED";
              const held = t.type === "SALE" && t.availableAt && t.availableAt > now;
              return (
                <li key={t.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3.5 text-sm sm:px-5">
                  <span className="min-w-0 flex-1 basis-56">
                    <span className="block font-semibold">{t.description}</span>
                    <span className="block text-xs text-slate-500">
                      {formatDateTime(t.createdAt)}
                      {t.withdrawal?.note && ` · ${t.withdrawal.note}`}
                    </span>
                  </span>
                  <TestBadge test={t.test} />
                  {refused ? (
                    <Badge tone="red">Refusé</Badge>
                  ) : t.status === "PENDING" ? (
                    <Badge tone="amber">En cours</Badge>
                  ) : held ? (
                    <Badge tone="gray">Retirable le {formatDate(t.availableAt!)}</Badge>
                  ) : (
                    <Badge tone="green">{t.type === "WITHDRAWAL" ? "Versé" : "Disponible"}</Badge>
                  )}
                  <span className={`w-32 text-right font-bold ${refused ? "text-slate-400 line-through" : t.amount > 0 ? "text-emerald-600" : "text-ink"}`}>
                    {t.amount > 0 ? "+" : "-"}
                    {formatFCFA(Math.abs(t.amount))}
                  </span>
                </li>
              );
            })}
          </ul>
          <Pagination base={`/dashboard/${storeId}/transactions`} page={page} total={count} />
        </section>
      )}
    </div>
  );
}
