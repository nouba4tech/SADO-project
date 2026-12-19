import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Boxes, CheckCircle2, Circle, Plus, ShoppingBag, Users, Wallet } from "lucide-react";
import { ShareButton } from "@/components/share";
import { appUrl } from "@/lib/app-url";
import { requireStore } from "@/lib/auth";
import { formatDate, formatFCFA, formatNumber } from "@/lib/format";
import { countedSales } from "@/lib/payments";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Tableau de bord" };

const MONTHS = 6;

export default async function OverviewPage({ params }: PageProps<"/dashboard/[storeId]">) {
  const { storeId } = await params;
  const { user, store, isOwner } = await requireStore(storeId);

  const since = new Date();
  since.setDate(1);
  since.setHours(0, 0, 0, 0);
  since.setMonth(since.getMonth() - (MONTHS - 1));

  const completedSales = { storeId, status: "COMPLETED" as const, ...countedSales() };
  const [customers, completed, published, products, payout, recentSales, periodSales] = await Promise.all([
    prisma.customer.count({ where: { storeId } }),
    prisma.order.aggregate({ where: completedSales, _count: true, _sum: { sellerAmount: true } }),
    prisma.product.count({ where: { storeId, status: "PUBLISHED" } }),
    prisma.product.count({ where: { storeId } }),
    prisma.payoutMethod.findUnique({ where: { storeId } }),
    prisma.order.findMany({
      where: completedSales,
      orderBy: { paidAt: "desc" },
      take: 5,
      include: { customer: { select: { firstName: true, lastName: true } }, items: { select: { productName: true } } },
    }),
    prisma.order.findMany({
      where: { ...completedSales, paidAt: { gte: since } },
      select: { paidAt: true, sellerAmount: true },
    }),
  ]);

  // Ventes par mois sur les 6 derniers mois.
  const months = Array.from({ length: MONTHS }, (_, i) => {
    const d = new Date(since);
    d.setMonth(since.getMonth() + i);
    return { key: `${d.getFullYear()}-${d.getMonth()}`, label: d.toLocaleDateString("fr-FR", { month: "short" }), count: 0, amount: 0 };
  });
  for (const sale of periodSales) {
    if (!sale.paidAt) continue;
    const month = months.find((m) => m.key === `${sale.paidAt!.getFullYear()}-${sale.paidAt!.getMonth()}`);
    if (month) {
      month.count += 1;
      month.amount += sale.sellerAmount;
    }
  }
  const maxAmount = Math.max(1, ...months.map((m) => m.amount));

  const stats = [
    { label: "Revenus totaux", value: formatFCFA(completed._sum.sellerAmount ?? 0), icon: Wallet, tone: "bg-brand-50 text-brand" },
    { label: "Commandes", value: formatNumber(completed._count), icon: ShoppingBag, tone: "bg-sun-50 text-amber-600" },
    { label: "Clients", value: formatNumber(customers), icon: Users, tone: "bg-flame-50 text-flame" },
    { label: "Produits publiés", value: formatNumber(published), icon: Boxes, tone: "bg-emerald-50 text-emerald-600" },
  ];

  const base = `/dashboard/${storeId}`;
  const steps = [
    { done: true, label: "Créer votre boutique", href: isOwner ? `${base}/settings` : base },
    ...(isOwner ? [{ done: Boolean(store.logoUrl || store.description), label: "Ajouter un logo ou une description", href: `${base}/settings` }] : []),
    { done: products > 0, label: "Ajouter votre premier produit", href: `${base}/products/new` },
    { done: published > 0, label: "Publier un produit", href: `${base}/products` },
    ...(isOwner ? [{ done: Boolean(payout), label: "Configurer votre moyen de retrait", href: `${base}/settings?tab=retrait` }] : []),
    { done: completed._count > 0, label: "Réaliser votre première vente", href: `/s/${store.slug}` },
  ];
  const stepsDone = steps.filter((s) => s.done).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Bonjour {user.name.split(" ")[0]} 👋</h1>
          <p className="mt-1 text-slate-500">Voici l&apos;activité de {store.name}.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <ShareButton url={`${appUrl()}/s/${store.slug}`} title={store.name} text={`Découvrez ${store.name}`} label="Partager ma boutique" />
          <Link href={`${base}/products/new`} className="btn-primary">
            <Plus size={18} /> Nouveau produit
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {stats.map(({ label, value, icon: Icon, tone }) => (
          <div key={label} className="card p-4 sm:p-5">
            <div className="flex items-center gap-3">
              <span className={`grid h-10 w-10 place-items-center rounded-xl ${tone}`}>
                <Icon size={19} />
              </span>
              <p className="text-sm font-semibold text-slate-600">{label}</p>
            </div>
            <p className="mt-4 text-xl font-extrabold tracking-tight sm:text-2xl">{value}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <section className="card p-6">
          <div className="flex items-baseline justify-between">
            <h2 className="text-lg font-bold">Ventes mensuelles</h2>
            <span className="text-xs text-slate-500">6 derniers mois</span>
          </div>
          <div className="mt-6 flex h-56 items-end gap-3 sm:gap-6">
            {months.map((month) => (
              <div key={month.key} className="flex h-full flex-1 flex-col items-center justify-end gap-2">
                <span className="text-xs font-semibold text-slate-500">{month.count > 0 ? month.count : ""}</span>
                <div
                  className="w-full max-w-14 rounded-t-lg bg-brand transition-all"
                  style={{ height: `${Math.max(2, (month.amount / maxAmount) * 100)}%`, opacity: month.amount ? 1 : 0.15 }}
                  title={`${month.count} vente(s) · ${formatFCFA(month.amount)}`}
                />
                <span className="text-xs capitalize text-slate-500">{month.label}</span>
              </div>
            ))}
          </div>
          {periodSales.length === 0 && (
            <p className="mt-4 text-center text-sm text-slate-500">Vos ventes apparaîtront ici dès votre première commande.</p>
          )}
        </section>

        <section className="card p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold">Bien démarrer</h2>
            <span className="rounded-full bg-brand-50 px-2.5 py-1 text-xs font-bold text-brand">
              {stepsDone}/{steps.length}
            </span>
          </div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full bg-sun" style={{ width: `${(stepsDone / steps.length) * 100}%` }} />
          </div>
          <ul className="mt-4 space-y-1">
            {steps.map((step) => (
              <li key={step.label}>
                <Link href={step.href} className="flex items-center gap-3 rounded-lg px-2 py-2 text-sm hover:bg-slate-50">
                  {step.done ? (
                    <CheckCircle2 size={19} className="shrink-0 text-emerald-500" />
                  ) : (
                    <Circle size={19} className="shrink-0 text-slate-300" />
                  )}
                  <span className={step.done ? "text-slate-400 line-through" : "font-semibold"}>{step.label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="card overflow-hidden">
        <div className="flex items-center justify-between px-6 py-5">
          <h2 className="text-lg font-bold">Dernières ventes</h2>
          <Link href={`${base}/sales`} className="flex items-center gap-1 text-sm font-bold text-brand">
            Tout voir <ArrowRight size={15} />
          </Link>
        </div>
        {recentSales.length === 0 ? (
          <p className="border-t border-slate-100 px-6 py-10 text-center text-sm text-slate-500">Aucune vente pour le moment.</p>
        ) : (
          <ul className="divide-y divide-slate-100 border-t border-slate-100">
            {recentSales.map((order) => (
              <li key={order.id} className="flex items-center gap-4 px-6 py-3.5 text-sm">
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{order.items.map((i) => i.productName).join(", ")}</span>
                  <span className="block text-slate-500">
                    {order.customer.firstName} {order.customer.lastName}
                  </span>
                </span>
                <span className="hidden text-slate-500 sm:block">{order.paidAt ? formatDate(order.paidAt) : ""}</span>
                <span className="font-bold text-emerald-600">+{formatFCFA(order.sellerAmount)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
