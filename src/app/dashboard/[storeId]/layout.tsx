import { cookies } from "next/headers";
import Link from "next/link";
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
  // Menu de gauche réduit aux icônes : le choix du vendeur est gardé dans un cookie.
  const mini = (await cookies()).get("sado_menu")?.value === "mini";

  return (
    <div id="shell" data-menu={mini ? "mini" : "full"} className="group/shell min-h-screen bg-white">
      <div className="transition-[padding] lg:pl-64 lg:group-data-[menu=mini]/shell:pl-20">
        <header className="sticky top-0 z-20 border-b border-slate-200 bg-white">
          <div className="flex h-20 items-center gap-2 px-4 sm:gap-4 sm:px-8">
            <Sidebar storeId={store.id} isOwner={isOwner} initialMini={mini} />
            <div className="ml-auto flex min-w-0 items-center gap-2 sm:gap-4">
              <StoreSwitcher stores={stores} currentId={store.id} />
              <Link href={`/s/${store.slug}`} target="_blank" className="btn-primary hidden shrink-0 md:inline-flex">
                Visiter la boutique
              </Link>
              <UserMenu name={user.name} email={user.email} initials={initials(user.name)} isAdmin={user.role === "ADMIN"} />
            </div>
          </div>
        </header>
        <main className="mx-auto max-w-[1600px] px-4 py-8 sm:px-8 sm:py-10">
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
