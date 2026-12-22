import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/logo";
import { accessibleBy, requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Administration", robots: { index: false } };

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const user = await requireAdmin();
  const hasStore = (await prisma.store.count({ where: accessibleBy(user.id) })) > 0;
  return (
    <div className="min-h-screen bg-canvas">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex min-h-[72px] max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3 sm:px-6">
          <Logo href="/admin" />
          <nav className="flex flex-wrap gap-x-5 gap-y-1 text-sm font-semibold text-slate-600">
            <Link href="/admin" className="hover:text-ink">Résumé</Link>
            <Link href="/admin/withdrawals" className="hover:text-ink">Retraits</Link>
            <Link href="/admin/kyc" className="hover:text-ink">Identités</Link>
            <Link href="/admin/stores" className="hover:text-ink">Boutiques</Link>
          </nav>
          <Link href={hasStore ? "/dashboard" : "/dashboard/new"} className="ml-auto text-sm font-semibold text-slate-500 hover:text-ink">{hasStore ? "Mes boutiques" : "Créer une boutique"}</Link>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">{children}</main>
    </div>
  );
}
