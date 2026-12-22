import type { Metadata } from "next";
import Link from "next/link";
import { accessibleBy, requireAdmin } from "@/lib/auth";
import { initials } from "@/lib/format";
import { countedSales } from "@/lib/payments";
import { prisma } from "@/lib/prisma";
import { UserMenu } from "../dashboard/[storeId]/user-menu";
import { AdminNav } from "./admin-nav";

export const metadata: Metadata = { title: "Administration", robots: { index: false } };

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const user = await requireAdmin();
  const [stores, kyc, withdrawals] = await Promise.all([
    prisma.store.count({ where: accessibleBy(user.id) }),
    prisma.kyc.count({ where: { status: "PENDING" } }),
    prisma.withdrawal.count({ where: { status: "PENDING", ...countedSales() } }),
  ]);
  return (
    <div className="min-h-screen bg-canvas">
      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 border-b border-slate-200 bg-white">
          <div className="flex h-[72px] items-center gap-3 px-4 sm:px-8">
            {/* Menu fixe à gauche sur grand écran, bouton du tiroir sur téléphone. */}
            <AdminNav counts={{ kyc, withdrawals }} />
            <div className="ml-auto flex items-center gap-3 sm:gap-4">
              <Link href={stores ? "/dashboard" : "/dashboard/new"} className="hidden text-sm font-semibold text-slate-500 hover:text-ink sm:block">
                {stores ? "Mes boutiques" : "Créer une boutique"}
              </Link>
              <UserMenu name={user.name} email={user.email} initials={initials(user.name)} isAdmin />
            </div>
          </div>
        </header>
        <main className="mx-auto max-w-[1400px] px-4 py-8 sm:px-8">{children}</main>
      </div>
    </div>
  );
}

