import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Boxes, Info, ShoppingCart, Users, Wallet } from "lucide-react";
import { requireStore } from "@/lib/auth";
import { TIME_ZONE, formatFCFA, formatNumber } from "@/lib/format";
import { countedSales } from "@/lib/payments";
import { prisma } from "@/lib/prisma";
import { SalesChart } from "./sales-chart";

export const metadata: Metadata = { title: "Tableau de bord" };

const MONTHS = 12;
const monthKey = (date: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(date).slice(0, 7); // AAAA-MM

export default async function OverviewPage({ params }: PageProps<"/dashboard/[storeId]">) {
  const { storeId } = await params;
  const { user, store, isOwner } = await requireStore(storeId);

  // Les 12 derniers mois, à l'heure du Tchad.
  const [year, month] = monthKey(new Date()).split("-").map(Number);
  const months = Array.from({ length: MONTHS }, (_, i) => {
    const date = new Date(Date.UTC(year, month - MONTHS + i, 15));
    const name = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("fr-FR", { ...options, timeZone: "UTC" }).format(date);
    return { key: date.toISOString().slice(0, 7), label: name({ month: "short" }), full: name({ month: "long", year: "numeric" }), count: 0, amount: 0 };
  });
  const since = new Date(`${months[0].key}-01T00:00:00+01:00`);

  const completedSales = { storeId, status: "COMPLETED" as const, ...countedSales() };
  const [customers, completed, published, products, payout, periodSales] = await Promise.all([
    prisma.customer.count({ where: { storeId } }),
    prisma.order.aggregate({ where: completedSales, _count: true, _sum: { sellerAmount: true } }),
    prisma.product.count({ where: { storeId, status: "PUBLISHED" } }),
    prisma.product.count({ where: { storeId } }),
    prisma.payoutMethod.findUnique({ where: { storeId }, select: { id: true } }),
    prisma.order.findMany({ where: { ...completedSales, paidAt: { gte: since } }, select: { paidAt: true, sellerAmount: true } }),
  ]);

  for (const sale of periodSales) {
    const target = months.find((m) => m.key === monthKey(sale.paidAt!));
    if (!target) continue;
    target.count += 1;
    target.amount += sale.sellerAmount;
  }

  const stats = [
    { label: "Total des clients", value: formatNumber(customers), icon: Users, info: "Personnes ayant passé commande." },
    { label: "Total des commandes", value: formatNumber(completed._count), icon: ShoppingCart, info: "Commandes payées ou gratuites." },
    { label: "Revenus totaux", value: formatFCFA(completed._sum.sellerAmount ?? 0), icon: Wallet, info: "Vos gains, commission déduite." },
    { label: "Produits publiés", value: formatNumber(published), icon: Boxes, info: "Visibles sur votre boutique." },
  ];

  // Nouveau vendeur : seulement la prochaine chose à faire, jusqu'à la première vente.
  const base = `/dashboard/${storeId}`;
  const steps = [
    { done: products > 0, label: "Ajoutez votre premier produit", href: `${base}/products/new` },
    { done: published > 0, label: "Publiez votre produit", href: `${base}/products` },
    ...(isOwner
      ? [
          { done: Boolean(payout), label: "Ajoutez votre numéro de retrait", href: `${base}/settings?tab=retrait` },
          { done: completed._count > 0, label: "Partagez votre boutique", href: `${base}/settings?tab=adresse` },
        ]
      : []),
  ];
  const next = steps.find((s) => !s.done);

  return (
    <div className="space-y-6 sm:space-y-8">
      <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Bienvenue {user.name.split(" ")[0]} !</h1>

      {next && !store.suspendedAt && (
        <Link href={next.href} className="flex items-center gap-4 rounded-2xl bg-brand-50 px-5 py-4 font-bold text-brand-800 hover:bg-brand-100">
          <span className="flex gap-1" aria-label={`Étape ${steps.indexOf(next) + 1} sur ${steps.length}`} role="img">
            {steps.map((s) => (
              <span key={s.label} className={`h-2 w-2 rounded-full ${s.done ? "bg-brand" : "bg-brand-200"}`} />
            ))}
          </span>
          <span className="flex-1">{next.label}</span>
          <ArrowRight size={18} className="shrink-0" />
        </Link>
      )}

      <dl className="grid grid-cols-2 gap-3 sm:gap-5 xl:grid-cols-4">
        {stats.map(({ label, value, icon: Icon, info }, i) => (
          <div key={label} className="card flex flex-col justify-between border-2 p-4 sm:p-6">
            <dt className="flex flex-wrap items-center gap-3 text-sm font-semibold text-slate-600 sm:flex-nowrap sm:text-base">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-600">
                <Icon size={21} />
              </span>
              <span className="min-w-0 basis-full sm:flex-1 sm:basis-auto">{label}</span>
              <span className="group relative hidden sm:block">
                <button type="button" aria-label={info} className="block rounded-full text-slate-400 hover:text-slate-600">
                  <Info size={18} />
                </button>
                <span
                  aria-hidden
                  className={`pointer-events-none absolute bottom-full z-10 mb-2 hidden w-48 rounded-lg bg-ink px-3 py-2 text-xs font-medium text-white group-focus-within:block group-hover:block ${i % 2 ? "right-0" : "-right-16"}`}
                >
                  {info}
                </span>
              </span>
            </dt>
            <dd className="mt-3 break-words text-xl font-extrabold tracking-tight sm:mt-5 sm:text-3xl">{value}</dd>
          </div>
        ))}
      </dl>

      <SalesChart points={months.map((m) => ({ label: m.label, full: m.full, count: m.count, text: formatFCFA(m.amount) }))} />
    </div>
  );
}
