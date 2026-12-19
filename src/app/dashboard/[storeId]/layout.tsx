import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { accessibleBy, requireStore } from "@/lib/auth";
import { initials } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { Sidebar } from "./sidebar";
import { StoreSwitcher } from "./store-switcher";
import { UserMenu } from "./user-menu";

export default async function StoreLayout({ children, params }: LayoutProps<"/dashboard/[storeId]">) {
  const { storeId } = await params;
  const { user, store, isOwner } = await requireStore(storeId);
  const stores = await prisma.store.findMany({ where: accessibleBy(user.id), orderBy: { createdAt: "asc" }, select: { id: true, name: true, color: true } });

  return (
    <div className="min-h-screen bg-canvas">
      <div className="lg:pl-60">
        <header className="sticky top-0 z-20 border-b border-slate-200 bg-white">
          <div className="flex h-[72px] items-center gap-3 px-4 sm:px-6">
            <Sidebar storeId={store.id} isOwner={isOwner} />
            <StoreSwitcher stores={stores} currentId={store.id} />
            <div className="ml-auto flex items-center gap-3">
              <Link href={`/s/${store.slug}`} target="_blank" className="btn-outline hidden sm:inline-flex">
                Visiter ma boutique <ExternalLink size={15} />
              </Link>
              <UserMenu name={user.name} email={user.email} initials={initials(user.name)} isAdmin={user.role === "ADMIN"} />
            </div>
          </div>
        </header>
        <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
          {store.suspendedAt && (
            <p role="alert" className="mb-6 rounded-xl border border-flame/20 bg-flame-50 px-4 py-3 text-sm font-medium text-flame">
              Boutique suspendue par l&apos;équipe SADO : elle n&apos;est plus visible et les ventes et retraits sont bloqués.
              {store.suspendedReason && <> Motif : {store.suspendedReason}.</>}
            </p>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}
