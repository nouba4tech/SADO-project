import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { requireStore } from "@/lib/auth";
import { initials } from "@/lib/format";
import { Sidebar } from "./sidebar";
import { UserMenu } from "./user-menu";

export default async function StoreLayout({ children, params }: LayoutProps<"/dashboard/[storeId]">) {
  const { storeId } = await params;
  const { user, store, isOwner } = await requireStore(storeId);

  return (
    <div className="min-h-screen bg-canvas">
      <div className="lg:pl-60">
        <header className="sticky top-0 z-20 border-b border-slate-200 bg-white">
          <div className="flex h-[72px] items-center gap-3 px-4 sm:px-6">
            <Sidebar storeId={store.id} isOwner={isOwner} />
            <Link
              href="/dashboard"
              className="flex min-w-0 items-center gap-2.5 rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold hover:bg-slate-50"
              title="Changer de boutique"
            >
              <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: store.color }} />
              <span className="truncate">{store.name}</span>
            </Link>
            <div className="ml-auto flex items-center gap-3">
              <Link href={`/s/${store.slug}`} target="_blank" className="btn-primary hidden sm:inline-flex">
                Voir ma boutique <ExternalLink size={15} />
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
