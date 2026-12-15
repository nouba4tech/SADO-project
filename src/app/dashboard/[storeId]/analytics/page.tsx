import type { Metadata } from "next";
import { Prisma } from "@prisma/client";
import { FilterTabs, PageHeader } from "@/components/dashboard-ui";
import { requireStore } from "@/lib/auth";
import { TIME_ZONE, formatFCFA, formatNumber } from "@/lib/format";
import { countedSales, paymentsAreLive } from "@/lib/payments";
import { prisma } from "@/lib/prisma";
import { countryName } from "@/lib/visits";
import { BarChart, type Point } from "./bar-chart";

export const metadata: Metadata = { title: "Analytiques" };

const PERIODS = [7, 30, 90];
const DAY = 24 * 60 * 60 * 1000;

const dayKey = (date: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(date); // AAAA-MM-JJ
const compact = new Intl.NumberFormat("fr-FR", { notation: "compact", maximumFractionDigits: 1 });

type Row = { label: string; value: number; text: string };

function Ranking({ title, rows, empty }: { title: string; rows: Row[]; empty: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <section className="card p-6">
      <h2 className="text-lg font-bold">{title}</h2>
      {rows.length === 0 ? (
        <p className="mt-4 text-sm text-slate-500">{empty}</p>
      ) : (
        <ol className="mt-4 space-y-3.5">
          {rows.map((r, i) => (
            <li key={i} className="text-sm">
              <span className="flex justify-between gap-4">
                <span className="truncate">{r.label}</span>
                <span className="shrink-0 font-semibold">{r.text}</span>
              </span>
              <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-slate-100">
                <span className="block h-full rounded-full bg-brand" style={{ width: `${(r.value / max) * 100}%` }} />
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

export default async function AnalyticsPage({ params, searchParams }: PageProps<"/dashboard/[storeId]/analytics">) {
  const { storeId } = await params;
  await requireStore(storeId);
  const sp = await searchParams;
  const period = PERIODS.find((p) => String(p) === sp.period) ?? 30;

  // Du premier jour à minuit (heure du Tchad) jusqu'à maintenant.
  const now = new Date();
  const days = Array.from({ length: period }, (_, i) => dayKey(new Date(now.getTime() - (period - 1 - i) * DAY)));
  const since = new Date(`${days[0]}T00:00:00+01:00`);

  const orderWhere = { storeId, status: "COMPLETED" as const, paidAt: { gte: since }, ...countedSales() };
  const onlyReal = paymentsAreLive() ? Prisma.sql`AND o."test" = false` : Prisma.empty;
  const [visitors, visitDays, sources, started, totals, orders, topProducts] = await Promise.all([
    prisma.$queryRaw<{ visitors: number }[]>`
      SELECT COUNT(DISTINCT "sessionId")::int AS visitors FROM "PageView" WHERE "storeId" = ${storeId} AND "createdAt" >= ${since}`,
    prisma.$queryRaw<{ day: string; views: number }[]>`
      SELECT to_char("createdAt" AT TIME ZONE 'UTC' AT TIME ZONE ${TIME_ZONE}, 'YYYY-MM-DD') AS day, COUNT(*)::int AS views
      FROM "PageView" WHERE "storeId" = ${storeId} AND "createdAt" >= ${since} GROUP BY 1`,
    prisma.$queryRaw<{ source: string | null; visitors: number }[]>`
      SELECT "source", COUNT(DISTINCT "sessionId")::int AS visitors
      FROM "PageView" WHERE "storeId" = ${storeId} AND "createdAt" >= ${since} GROUP BY 1 ORDER BY 2 DESC LIMIT 6`,
    prisma.order.count({ where: { storeId, createdAt: { gte: since } } }),
    prisma.order.aggregate({ where: orderWhere, _count: true, _sum: { sellerAmount: true } }),
    prisma.order.findMany({
      where: orderWhere,
      select: { paidAt: true, sellerAmount: true, total: true, customer: { select: { id: true, firstName: true, lastName: true, country: true } } },
    }),
    prisma.$queryRaw<{ name: string; sales: number; amount: number }[]>`
      SELECT p."name", COUNT(*)::int AS sales, SUM(o."sellerAmount")::int AS amount
      FROM "OrderItem" i JOIN "Order" o ON o."id" = i."orderId" JOIN "Product" p ON p."id" = i."productId"
      WHERE o."storeId" = ${storeId} AND o."status" = 'COMPLETED' AND o."paidAt" >= ${since} ${onlyReal}
      GROUP BY p."id", p."name" ORDER BY amount DESC, sales DESC LIMIT 5`,
  ]);

  const uniqueVisitors = visitors[0]?.visitors ?? 0;
  const views = visitDays.reduce((sum, d) => sum + d.views, 0);
  const sales = totals._count;
  const revenue = totals._sum.sellerAmount ?? 0;

  const revenueByDay = new Map<string, number>();
  const byCountry = new Map<string, number>();
  const byCustomer = new Map<string, { label: string; spent: number; count: number }>();
  for (const o of orders) {
    const key = dayKey(o.paidAt!);
    revenueByDay.set(key, (revenueByDay.get(key) ?? 0) + o.sellerAmount);
    const country = countryName(o.customer.country);
    byCountry.set(country, (byCountry.get(country) ?? 0) + 1);
    const c = byCustomer.get(o.customer.id) ?? { label: `${o.customer.firstName} ${o.customer.lastName}`, spent: 0, count: 0 };
    byCustomer.set(o.customer.id, { ...c, spent: c.spent + o.total, count: c.count + 1 });
  }

  const series = (values: Map<string, number>, text: (n: number) => string): Point[] =>
    days.map((day) => {
      const date = new Date(`${day}T12:00:00Z`);
      const value = values.get(day) ?? 0;
      return {
        label: new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", timeZone: "UTC" }).format(date),
        full: new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(date),
        value,
        text: text(value),
      };
    });
  const viewPoints = series(new Map(visitDays.map((d) => [d.day, d.views])), (n) => `${formatNumber(n)} page${n > 1 ? "s" : ""} vue${n > 1 ? "s" : ""}`);
  const revenuePoints = series(revenueByDay, formatFCFA);
  const axis = (points: Point[]) => {
    const max = Math.max(...points.map((p) => p.value));
    return { axisMax: max ? compact.format(max) : "", axisMid: max > 1 ? compact.format(max / 2) : "" };
  };

  const percent = (part: number, whole: number) => (whole > 0 ? `${((part / whole) * 100).toFixed(1).replace(".", ",")} %` : "—");
  const salesText = (n: number) => `${formatNumber(n)} vente${n > 1 ? "s" : ""}`;

  return (
    <div>
      <PageHeader title="Analytiques" description="Vos propres visites ne sont pas comptées.">
        <FilterTabs active={String(period)} tabs={PERIODS.map((p) => ({ key: String(p), label: `${p} jours`, href: `/dashboard/${storeId}/analytics?period=${p}` }))} />
      </PageHeader>

      <dl className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {[
          { label: "Visiteurs", value: formatNumber(uniqueVisitors), hint: `${formatNumber(views)} pages vues` },
          { label: "Commandes commencées", value: formatNumber(started), hint: `${percent(started, uniqueVisitors)} des visiteurs` },
          { label: "Ventes", value: formatNumber(sales), hint: "Payées ou gratuites" },
          { label: "Taux de conversion", value: percent(sales, uniqueVisitors), hint: "Ventes pour 100 visiteurs" },
        ].map((s) => (
          <div key={s.label} className="card p-4 sm:p-5">
            <dt className="text-sm font-semibold text-slate-600">{s.label}</dt>
            <dd className="mt-2 text-xl font-extrabold tracking-tight sm:text-2xl">{s.value}</dd>
            <dd className="mt-1 text-xs text-slate-500">{s.hint}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <BarChart key={`r${period}`} title="Revenus par jour (net vendeur)" total={formatFCFA(revenue)} points={revenuePoints} {...axis(revenuePoints)} />
        <BarChart key={`v${period}`} title="Pages vues par jour" total={formatNumber(views)} points={viewPoints} {...axis(viewPoints)} />
        <Ranking title="Meilleurs produits" empty="Aucune vente sur cette période." rows={topProducts.map((p) => ({ label: p.name, value: p.amount, text: `${formatFCFA(p.amount)} · ${salesText(p.sales)}` }))} />
        <Ranking
          title="Origine des visiteurs"
          empty="Aucune visite sur cette période."
          rows={sources.map((s) => ({ label: s.source ?? "Accès direct", value: s.visitors, text: formatNumber(s.visitors) }))}
        />
        <Ranking
          title="Meilleurs clients"
          empty="Aucune vente sur cette période."
          rows={[...byCustomer.values()].sort((a, b) => b.spent - a.spent).slice(0, 5).map((c) => ({ label: c.label, value: c.spent, text: `${formatFCFA(c.spent)} · ${c.count} achat${c.count > 1 ? "s" : ""}` }))}
        />
        <Ranking
          title="Ventes par pays"
          empty="Aucune vente sur cette période."
          rows={[...byCountry].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([label, n]) => ({ label, value: n, text: salesText(n) }))}
        />
      </div>
      <p className="mt-6 text-sm text-slate-500">
        Astuce : ajoutez <code className="rounded bg-slate-100 px-1.5 py-0.5">?src=whatsapp</code> à un lien partagé pour savoir d&apos;où viennent vos visiteurs.
      </p>
    </div>
  );
}
