import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, ArrowDownRight, ArrowRight, ArrowUpRight, CircleCheck, FlaskConical, Minus } from "lucide-react";
import { FilterTabs } from "@/components/dashboard-ui";
import { PERIODS, adminDashboard, periodKey } from "@/lib/admin-stats";
import { requireAdmin } from "@/lib/auth";
import { formatDateTime, formatFCFA, formatNumber } from "@/lib/format";
import { merchantGain, treasury } from "@/lib/merchant";
import { countedSales, paymentMethodLabel, paymentMode, paymentsAreLive } from "@/lib/payments";
import { prisma } from "@/lib/prisma";
import { TrendChart } from "./trend-chart";

export const metadata: Metadata = { title: "Tableau de bord · Administration" };

// Évolution par rapport à la période d'avant, avec une flèche et un texte (jamais la couleur seule).
function Delta({ now, before, inverse = false }: { now: number; before: number; inverse?: boolean }) {
  if (before === 0 && now === 0) return <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-400"><Minus size={14} /> stable</span>;
  if (before === 0) return <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700"><ArrowUpRight size={14} /> nouveau</span>;
  const change = Math.round(((now - before) / before) * 100);
  if (change === 0) return <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500"><Minus size={14} /> stable</span>;
  const good = inverse ? change < 0 : change > 0;
  const Icon = change > 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={`inline-flex items-center gap-1 text-xs font-semibold ${good ? "text-emerald-700" : "text-flame"}`}>
      <Icon size={14} /> {change > 0 ? "+" : ""}
      {formatNumber(change)} %
    </span>
  );
}

// Barres horizontales : part de chaque ligne dans le total.
function Breakdown({ title, rows, empty }: { title: string; rows: { key: string; label: string; count: number; amount: number }[]; empty: string }) {
  const total = rows.reduce((s, r) => s + r.amount, 0);
  return (
    <section className="card p-6">
      <h2 className="text-base font-bold">{title}</h2>
      {rows.length === 0 ? (
        <p className="mt-6 text-sm text-slate-500">{empty}</p>
      ) : (
        <ul className="mt-4 space-y-3.5">
          {rows.slice(0, 6).map((r) => {
            const share = total ? Math.round((r.amount / total) * 100) : 0;
            return (
              <li key={r.key}>
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="truncate font-semibold">{r.label}</span>
                  <span className="shrink-0 tabular-nums text-slate-600">
                    {formatFCFA(r.amount)} <span className="text-slate-400">· {share} %</span>
                  </span>
                </div>
                <div className="mt-1.5 h-2 rounded-full bg-slate-100">
                  <div className="h-2 rounded-full bg-brand" style={{ width: `${Math.max(share, 2)}%` }} />
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  {formatNumber(r.count)} paiement{r.count > 1 ? "s" : ""}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export default async function AdminDashboardPage({ searchParams }: PageProps<"/admin">) {
  await requireAdmin();
  const key = periodKey((await searchParams).p);
  const mode = paymentMode();
  const [data, kyc, waiting, blocked, totals, duplicates, gain, cards] = await Promise.all([
    adminDashboard(key),
    prisma.kyc.count({ where: { status: "PENDING" } }),
    prisma.withdrawal.aggregate({ where: { status: "PENDING", ...countedSales() }, _count: true, _sum: { amount: true } }),
    prisma.withdrawal.count({ where: { status: "PENDING", lastError: { not: null }, ...countedSales() } }),
    Promise.all([prisma.user.count(), prisma.store.count(), prisma.store.count({ where: { suspendedAt: { not: null } } })]),
    prisma.$queryRaw<{ reference: string; phone: string; amount: number }[]>`
      SELECT o."reference", p."phone", p."amountFcfa" AS "amount" FROM "Payment" p JOIN "Order" o ON o."id" = p."orderId"
      WHERE p."status" = 'SUCCEEDED' AND p."test" = false AND p."externalId" IS DISTINCT FROM o."paymentRef" LIMIT 20`,
    merchantGain(),
    prisma.payment.groupBy({ by: ["currency"], where: { status: "SUCCEEDED", test: false, gateway: "MONEROO" }, _sum: { amount: true } }),
  ]);
  const funds = mode === "live" ? await treasury(gain.owed) : null;
  const missing = funds?.filter((f) => f.missing > 0) ?? [];
  const { current: c, previous: p } = data;
  const rate = (t: typeof c) => (t.paid + t.failed ? Math.round((t.paid / (t.paid + t.failed)) * 100) : 0);
  const basket = (t: typeof c) => (t.sales ? Math.round(t.volume / t.sales) : 0);
  const [users, stores, suspended] = totals;

  const todo = [
    kyc > 0 && { href: "/admin/kyc", text: `${kyc} identité${kyc > 1 ? "s" : ""} à vérifier`, urgent: true },
    blocked > 0 && { href: "/admin/withdrawals?status=pending", text: `${blocked} retrait${blocked > 1 ? "s" : ""} bloqué${blocked > 1 ? "s" : ""}`, urgent: true },
    duplicates.length > 0 && { href: "#doublons", text: `${duplicates.length} client${duplicates.length > 1 ? "s" : ""} débité${duplicates.length > 1 ? "s" : ""} deux fois`, urgent: true },
    ...missing.map((f) => ({ href: "#tresorerie", text: `Solde ${f.currency} insuffisant : manque ${formatFCFA(f.missing)}`, urgent: true })),
    waiting._count > blocked && { href: "/admin/withdrawals?status=pending", text: `${waiting._count - blocked} retrait${waiting._count - blocked > 1 ? "s" : ""} en cours d'envoi`, urgent: false },
  ].filter(Boolean) as { href: string; text: string; urgent: boolean }[];

  const kpis = [
    { label: "Volume des ventes", value: formatFCFA(c.volume), delta: <Delta now={c.volume} before={p.volume} /> },
    { label: "Revenus SaDo", value: formatFCFA(c.revenue), delta: <Delta now={c.revenue} before={p.revenue} />, hint: "Commissions et frais clients, moins les frais de paiement" },
    { label: "Ventes", value: formatNumber(c.sales), delta: <Delta now={c.sales} before={p.sales} /> },
    { label: "Panier moyen", value: formatFCFA(basket(c)), delta: <Delta now={basket(c)} before={basket(p)} /> },
    { label: "Nouveaux inscrits", value: formatNumber(c.users), delta: <Delta now={c.users} before={p.users} />, hint: `${formatNumber(users)} au total` },
    { label: "Nouvelles boutiques", value: formatNumber(c.stores), delta: <Delta now={c.stores} before={p.stores} />, hint: `${formatNumber(stores)} au total${suspended ? `, ${suspended} suspendue${suspended > 1 ? "s" : ""}` : ""}` },
    { label: "Paiements réussis", value: c.paid + c.failed ? `${rate(c)} %` : "—", delta: <Delta now={rate(c)} before={rate(p)} />, hint: `${formatNumber(c.paid)} réussis, ${formatNumber(c.failed)} échoués` },
    { label: "Versé aux vendeurs", value: formatFCFA(c.payouts), delta: <Delta now={c.payouts} before={p.payouts} /> },
  ];

  return (
    <div className="min-w-0 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Tableau de bord</h1>
          <p className="mt-1 text-sm text-slate-500">
            {PERIODS[key].label} glissants, comparés aux {PERIODS[key].label} d&apos;avant.
          </p>
        </div>
        <FilterTabs active={key} tabs={Object.entries(PERIODS).map(([k, v]) => ({ key: k, label: v.label, href: k === "30j" ? "/admin" : `/admin?p=${k}` }))} />
      </div>

      {!paymentsAreLive() && (
        <p className="flex items-start gap-2 rounded-xl bg-sun-50 px-4 py-3 text-sm font-medium text-amber-800">
          <FlaskConical size={16} className="mt-0.5 shrink-0" /> Mode test : les montants sont fictifs, aucun argent ne circule.
        </p>
      )}

      <section className={`card flex flex-wrap items-center gap-x-6 gap-y-3 p-4 ${todo.some((t) => t.urgent) ? "border-flame/30" : ""}`}>
        <h2 className="flex items-center gap-2 text-sm font-bold">
          {todo.some((t) => t.urgent) ? <AlertTriangle size={18} className="text-flame" /> : <CircleCheck size={18} className="text-emerald-600" />}
          À traiter
        </h2>
        {todo.length === 0 ? (
          <p className="text-sm text-slate-500">Rien en attente.</p>
        ) : (
          todo.map((t) => (
            <Link key={t.text} href={t.href} className={`inline-flex items-center gap-1.5 text-sm font-semibold hover:underline ${t.urgent ? "text-flame" : "text-slate-700"}`}>
              {t.text} <ArrowRight size={14} />
            </Link>
          ))
        )}
      </section>

      <dl className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4 [&>*]:min-w-0">
        {kpis.map((k) => (
          <div key={k.label} className="card p-5">
            <dt className="text-sm font-semibold text-slate-600">{k.label}</dt>
            <dd className="mt-2 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <span className="text-xl font-extrabold tracking-tight tabular-nums sm:text-2xl">{k.value}</span>
              {k.delta}
            </dd>
            {k.hint && <p className="mt-1.5 text-xs text-slate-500">{k.hint}</p>}
          </div>
        ))}
      </dl>

      <TrendChart points={data.points} totals={{ volume: c.volume, revenue: c.revenue, sales: c.sales, users: c.users }} />

      <div className="grid gap-6 lg:grid-cols-2 [&>*]:min-w-0">
        <Breakdown title="Ventes par pays" rows={data.countries} empty="Aucun paiement sur la période." />
        <Breakdown
          title="Moyens de paiement"
          rows={data.methods.map((m) => ({ ...m, label: paymentMethodLabel(m.key) }))}
          empty="Aucun paiement sur la période."
        />
      </div>

      <section className="card overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-6 pt-6">
          <h2 className="text-base font-bold">Meilleures boutiques</h2>
          <Link href="/admin/stores" className="text-sm font-semibold text-brand hover:underline">Toutes les boutiques</Link>
        </div>
        {data.topStores.length === 0 ? (
          <p className="px-6 pb-6 pt-4 text-sm text-slate-500">Aucune vente sur la période.</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[520px] text-left text-sm">
              <thead className="text-xs text-slate-500">
                <tr className="border-b border-slate-100">
                  <th className="px-6 py-2 font-semibold">Boutique</th>
                  <th className="px-6 py-2 text-right font-semibold">Ventes</th>
                  <th className="px-6 py-2 text-right font-semibold">Volume</th>
                  <th className="px-6 py-2 text-right font-semibold">Commission SaDo</th>
                </tr>
              </thead>
              <tbody>
                {data.topStores.map((s, i) => (
                  <tr key={s.id} className="border-b border-slate-100 last:border-0">
                    <td className="px-6 py-3">
                      <span className="mr-2 text-slate-400 tabular-nums">{i + 1}.</span>
                      <Link href={`/admin/stores?q=${encodeURIComponent(s.slug)}`} className="font-semibold hover:underline">{s.name}</Link>
                    </td>
                    <td className="px-6 py-3 text-right tabular-nums">{formatNumber(s.sales)}</td>
                    <td className="px-6 py-3 text-right tabular-nums">{formatFCFA(s.volume)}</td>
                    <td className="px-6 py-3 text-right font-semibold tabular-nums">{formatFCFA(s.fees)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-2 [&>*]:min-w-0">
        <section className="card p-6">
          <h2 className="text-base font-bold">Dernières ventes</h2>
          <ul className="mt-3 divide-y divide-slate-100 text-sm">
            {data.recentSales.map((o) => (
              <li key={o.id} className="flex items-center justify-between gap-4 py-2.5">
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{o.items[0]?.productName ?? o.reference}</span>
                  <span className="block truncate text-xs text-slate-500">
                    {o.store.name} · {o.paidAt ? formatDateTime(o.paidAt) : ""}
                  </span>
                </span>
                <span className="shrink-0 font-semibold tabular-nums">{formatFCFA(o.total)}</span>
              </li>
            ))}
            {data.recentSales.length === 0 && <li className="py-2.5 text-slate-500">Aucune vente pour le moment.</li>}
          </ul>
        </section>
        <section className="card p-6">
          <h2 className="text-base font-bold">Derniers inscrits</h2>
          <ul className="mt-3 divide-y divide-slate-100 text-sm">
            {data.recentUsers.map((u) => (
              <li key={u.id} className="flex items-center justify-between gap-4 py-2.5">
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{u.name}</span>
                  <span className="block truncate text-xs text-slate-500">{u.email}</span>
                </span>
                <span className="shrink-0 text-right text-xs text-slate-500">
                  {formatDateTime(u.createdAt)}
                  <span className="block">{u._count.stores ? `${u._count.stores} boutique${u._count.stores > 1 ? "s" : ""}` : "sans boutique"}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {duplicates.length > 0 && (
        <section id="doublons" className="rounded-2xl border border-flame/20 bg-flame-50 p-5 text-sm text-flame">
          <h2 className="font-bold">Clients débités deux fois, à rembourser</h2>
          <ul className="mt-2 space-y-1">
            {duplicates.map((d, i) => (
              <li key={i}>
                {d.reference} · {d.phone} · {formatFCFA(d.amount)}
              </li>
            ))}
          </ul>
        </section>
      )}

      {(funds || cards.length > 0) && (
        <section id="tresorerie" className="card p-6 text-sm">
          <h2 className="text-base font-bold">Trésorerie par devise</h2>
          <p className="mt-1 text-slate-600">Chaque vendeur est payé avec l&apos;argent reçu dans sa devise. S&apos;il en manque, demandez la conversion à Monerails : les retraits repartent seuls.</p>
          <ul className="mt-3 divide-y divide-slate-100">
            {funds
              ?.filter((f) => f.local > 0 || f.due > 0)
              .map((f) => (
                <li key={f.currency} className="flex flex-wrap justify-between gap-x-4 gap-y-1 py-2">
                  <strong>
                    {formatNumber(f.local)} {f.currency}
                  </strong>
                  <span className="text-slate-600">dû aux vendeurs : {formatFCFA(f.due)}</span>
                  <span className={`inline-flex items-center gap-1 font-semibold ${f.missing > 0 ? "text-flame" : "text-emerald-700"}`}>
                    {f.missing > 0 ? <AlertTriangle size={14} /> : <CircleCheck size={14} />}
                    {f.missing > 0 ? `manque ${formatFCFA(f.missing)}` : "suffisant"}
                  </span>
                </li>
              ))}
            {cards.map((m) => (
              <li key={m.currency} className="py-2">
                <strong>
                  {formatNumber(m._sum.amount ?? 0)} {m.currency}
                </strong>{" "}
                reçus par carte (Moneroo), à transférer vers Monerails
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
