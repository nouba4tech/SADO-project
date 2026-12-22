import "server-only";
import { Prisma } from "@prisma/client";
import { TIME_ZONE } from "./format";
import { paymentsAreLive } from "./payments";
import { prisma } from "./prisma";

// Chiffres du tableau de bord de l'équipe SaDo, sur une période et la période d'avant.

export const PERIODS = {
  "7j": { label: "7 jours", days: 7, unit: "day" },
  "30j": { label: "30 jours", days: 30, unit: "day" },
  "90j": { label: "90 jours", days: 90, unit: "week" },
  "12m": { label: "12 mois", days: 365, unit: "month" },
} as const;
export type PeriodKey = keyof typeof PERIODS;
export const periodKey = (value: unknown): PeriodKey => (typeof value === "string" && value in PERIODS ? (value as PeriodKey) : "30j");

type Totals = { sales: number; volume: number; revenue: number; users: number; stores: number; paid: number; failed: number; payouts: number };

// Seules les ventes réelles comptent une fois les paiements réels activés.
const realOnly = () => (paymentsAreLive() ? Prisma.sql`AND o."test" = false` : Prisma.empty);

async function totals(from: Date, to: Date): Promise<Totals> {
  const live = paymentsAreLive();
  const [orders, users, stores, payments, payouts] = await Promise.all([
    prisma.$queryRaw<{ sales: number; volume: number; revenue: number }[]>`
      SELECT count(*)::int AS "sales", coalesce(sum(o."total"), 0)::int AS "volume",
             coalesce(sum(o."fees" + o."paymentFee" - coalesce(p."fee", 0)), 0)::int AS "revenue"
      FROM "Order" o
      LEFT JOIN (SELECT "orderId", sum("fee") AS "fee" FROM "Payment" WHERE "status" = 'SUCCEEDED' GROUP BY "orderId") p ON p."orderId" = o."id"
      WHERE o."status" = 'COMPLETED' AND o."paidAt" >= ${from} AND o."paidAt" < ${to} ${realOnly()}`,
    prisma.user.count({ where: { createdAt: { gte: from, lt: to } } }),
    prisma.store.count({ where: { createdAt: { gte: from, lt: to } } }),
    prisma.payment.groupBy({ by: ["status"], where: { createdAt: { gte: from, lt: to }, status: { in: ["SUCCEEDED", "FAILED"] }, ...(live ? { test: false } : {}) }, _count: true }),
    prisma.withdrawal.aggregate({ where: { status: "CONFIRMED", processedAt: { gte: from, lt: to }, ...(live ? { test: false } : {}) }, _sum: { amount: true } }),
  ]);
  const count = (s: string) => payments.find((p) => p.status === s)?._count ?? 0;
  return { ...orders[0], users, stores, paid: count("SUCCEEDED"), failed: count("FAILED"), payouts: payouts._sum.amount ?? 0 };
}

export type TrendPoint = { key: string; label: string; full: string; volume: number; revenue: number; sales: number; users: number };

// Début de chaque case (jour, semaine ou mois) à l'heure du Tchad.
function buckets(unit: "day" | "week" | "month", days: number, now: Date) {
  const local = (d: Date) => new Date(d.toLocaleString("en-US", { timeZone: TIME_ZONE }));
  const start = local(now);
  start.setHours(0, 0, 0, 0);
  const list: Date[] = [];
  if (unit === "day") {
    for (let i = days - 1; i >= 0; i--) list.push(new Date(start.getFullYear(), start.getMonth(), start.getDate() - i));
  } else if (unit === "week") {
    const monday = new Date(start.getFullYear(), start.getMonth(), start.getDate() - ((start.getDay() + 6) % 7));
    for (let i = Math.ceil(days / 7) - 1; i >= 0; i--) list.push(new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() - 7 * i));
  } else {
    for (let i = 11; i >= 0; i--) list.push(new Date(start.getFullYear(), start.getMonth() - i, 1));
  }
  return list;
}

const pad = (n: number) => String(n).padStart(2, "0");
const keyOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

async function trend(key: PeriodKey, now: Date): Promise<TrendPoint[]> {
  const { unit, days } = PERIODS[key];
  const list = buckets(unit, days, now);
  // Bornes en UTC : le Tchad est à UTC+1 toute l'année.
  const from = new Date(Date.UTC(list[0].getFullYear(), list[0].getMonth(), list[0].getDate()) - 60 * 60 * 1000);
  const [orders, users] = await Promise.all([
    prisma.$queryRaw<{ b: Date; sales: number; volume: number; revenue: number }[]>`
      SELECT date_trunc(${unit}, o."paidAt" AT TIME ZONE 'UTC' AT TIME ZONE ${TIME_ZONE}) AS "b",
             count(*)::int AS "sales", coalesce(sum(o."total"), 0)::int AS "volume",
             coalesce(sum(o."fees" + o."paymentFee" - coalesce(p."fee", 0)), 0)::int AS "revenue"
      FROM "Order" o
      LEFT JOIN (SELECT "orderId", sum("fee") AS "fee" FROM "Payment" WHERE "status" = 'SUCCEEDED' GROUP BY "orderId") p ON p."orderId" = o."id"
      WHERE o."status" = 'COMPLETED' AND o."paidAt" >= ${from} ${realOnly()}
      GROUP BY 1`,
    prisma.$queryRaw<{ b: Date; users: number }[]>`
      SELECT date_trunc(${unit}, "createdAt" AT TIME ZONE 'UTC' AT TIME ZONE ${TIME_ZONE}) AS "b", count(*)::int AS "users"
      FROM "User" WHERE "createdAt" >= ${from} GROUP BY 1`,
  ]);
  // date_trunc renvoie une date locale sans fuseau : Prisma la lit comme de l'UTC.
  const utcKey = (d: Date) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
  const byKey = new Map(orders.map((o) => [utcKey(o.b), o]));
  const usersByKey = new Map(users.map((u) => [utcKey(u.b), u.users]));
  const short = new Intl.DateTimeFormat("fr-FR", unit === "month" ? { month: "short" } : { day: "numeric", month: "short" });
  const long = new Intl.DateTimeFormat("fr-FR", unit === "month" ? { month: "long", year: "numeric" } : { weekday: "long", day: "numeric", month: "long" });
  return list.map((d) => {
    const k = keyOf(d);
    const o = byKey.get(k);
    return {
      key: k,
      label: short.format(d).replace(".", ""),
      full: unit === "week" ? `Semaine du ${new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long" }).format(d)}` : long.format(d),
      volume: o?.volume ?? 0,
      revenue: o?.revenue ?? 0,
      sales: o?.sales ?? 0,
      users: usersByKey.get(k) ?? 0,
    };
  });
}

const regionName = new Intl.DisplayNames(["fr"], { type: "region" });
export const countryName = (code: string) => {
  try {
    return regionName.of(code) ?? code;
  } catch {
    return code;
  }
};

export async function adminDashboard(key: PeriodKey) {
  const now = new Date();
  const length = PERIODS[key].days * 24 * 60 * 60 * 1000;
  const from = new Date(now.getTime() - length);
  const before = new Date(from.getTime() - length);
  const live = paymentsAreLive();
  const real = live ? { test: false } : {};

  const [current, previous, points, byCountry, byMethod, topStores, recentSales, recentUsers] = await Promise.all([
    totals(from, now),
    totals(before, from),
    trend(key, now),
    prisma.payment.groupBy({ by: ["country"], where: { status: "SUCCEEDED", createdAt: { gte: from }, ...real }, _count: true, _sum: { amountFcfa: true } }),
    prisma.payment.groupBy({ by: ["provider"], where: { status: "SUCCEEDED", createdAt: { gte: from }, ...real }, _count: true, _sum: { amountFcfa: true } }),
    prisma.order.groupBy({
      by: ["storeId"],
      where: { status: "COMPLETED", paidAt: { gte: from }, ...real },
      _count: true,
      _sum: { total: true, fees: true },
      orderBy: { _sum: { total: "desc" } },
      take: 5,
    }),
    prisma.order.findMany({
      where: { status: "COMPLETED", ...real },
      orderBy: { paidAt: "desc" },
      take: 6,
      select: { id: true, reference: true, total: true, paidAt: true, store: { select: { name: true } }, items: { select: { productName: true }, take: 1 } },
    }),
    prisma.user.findMany({ orderBy: { createdAt: "desc" }, take: 6, select: { id: true, name: true, email: true, createdAt: true, _count: { select: { stores: true } } } }),
  ]);
  const storeNames = await prisma.store.findMany({ where: { id: { in: topStores.map((s) => s.storeId) } }, select: { id: true, name: true, slug: true } });

  return {
    current,
    previous,
    points,
    countries: byCountry
      .map((c) => ({ key: c.country, label: countryName(c.country), count: c._count, amount: c._sum.amountFcfa ?? 0 }))
      .sort((a, b) => b.amount - a.amount),
    methods: byMethod.map((m) => ({ key: m.provider, count: m._count, amount: m._sum.amountFcfa ?? 0 })).sort((a, b) => b.amount - a.amount),
    topStores: topStores.map((s) => ({ ...storeNames.find((n) => n.id === s.storeId)!, sales: s._count, volume: s._sum.total ?? 0, fees: s._sum.fees ?? 0 })).filter((s) => s.name),
    recentSales,
    recentUsers,
  };
}
