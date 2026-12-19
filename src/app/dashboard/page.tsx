import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, ExternalLink, Plus } from "lucide-react";
import { Badge } from "@/components/dashboard-ui";
import { Logo } from "@/components/logo";
import { accessibleBy, requireUser } from "@/lib/auth";
import { appUrl } from "@/lib/app-url";
import { formatFCFA, formatNumber, initials } from "@/lib/format";
import { countedSales } from "@/lib/payments";
import { prisma } from "@/lib/prisma";
import { textOn } from "@/lib/storefront";
import { UserMenu } from "./[storeId]/user-menu";

export const metadata: Metadata = { title: "Vos boutiques" };

// Point d'entrée après la connexion : toutes les boutiques du vendeur.
export default async function StoresPage() {
  const user = await requireUser();
  const stores = await prisma.store.findMany({
    where: accessibleBy(user.id),
    orderBy: { createdAt: "asc" },
    include: { _count: { select: { products: { where: { status: "PUBLISHED" } } } } },
  });
  if (stores.length === 0) redirect("/dashboard/new");

  const sales = await prisma.order.groupBy({
    by: ["storeId"],
    where: { storeId: { in: stores.map((s) => s.id) }, status: "COMPLETED", ...countedSales() },
    _count: true,
    _sum: { sellerAmount: true },
  });
  const host = appUrl().replace(/^https?:\/\//, "");

  return (
    <div className="min-h-screen bg-canvas">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-[72px] max-w-6xl items-center justify-between px-4 sm:px-6">
          <Logo href="/dashboard" />
          <UserMenu name={user.name} email={user.email} initials={initials(user.name)} isAdmin={user.role === "ADMIN"} />
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Vos boutiques</h1>
            <p className="mt-1 text-sm text-slate-500">Choisissez une boutique à gérer, ou créez-en une nouvelle.</p>
          </div>
          <Link href="/dashboard/new" className="btn-primary">
            <Plus size={18} /> Nouvelle boutique
          </Link>
        </div>

        <ul className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {stores.map((store) => {
            const sold = sales.find((s) => s.storeId === store.id);
            return (
              <li key={store.id} className="card flex flex-col overflow-hidden">
                <div className="h-2" style={{ background: store.color }} />
                <div className="flex flex-1 flex-col p-5">
                  <div className="flex items-center gap-3">
                    <span className="relative grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-xl font-bold text-white" style={{ background: store.color, color: textOn(store.color) }}>
                      {store.logoUrl ? <Image src={store.logoUrl} alt="" fill sizes="48px" className="object-cover" /> : initials(store.name)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-bold">{store.name}</span>
                      <a href={`/s/${store.slug}`} target="_blank" className="flex items-center gap-1 text-xs text-slate-500 hover:text-brand">
                        <span className="truncate">
                          {host}/s/{store.slug}
                        </span>
                        <ExternalLink size={12} className="shrink-0" />
                      </a>
                    </span>
                  </div>
                  {(store.suspendedAt || store.ownerId !== user.id) && (
                    <p className="mt-3">{store.suspendedAt ? <Badge tone="red">Suspendue</Badge> : <Badge tone="blue">Membre de l&apos;équipe</Badge>}</p>
                  )}
                  <dl className="mb-5 mt-5 grid grid-cols-3 gap-2 text-center">
                    {[
                      { label: "Ventes", value: formatNumber(sold?._count ?? 0) },
                      { label: "Revenus", value: formatFCFA(sold?._sum.sellerAmount ?? 0) },
                      { label: "En ligne", value: formatNumber(store._count.products) },
                    ].map((s) => (
                      <div key={s.label} className="rounded-xl bg-slate-50 px-1 py-2.5">
                        <dd className="text-sm font-extrabold">{s.value}</dd>
                        <dt className="text-xs text-slate-500">{s.label}</dt>
                      </div>
                    ))}
                  </dl>
                  <Link href={`/dashboard/${store.id}`} className="btn-outline mt-auto w-full">
                    Gérer la boutique <ArrowRight size={16} />
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>
      </main>
    </div>
  );
}
