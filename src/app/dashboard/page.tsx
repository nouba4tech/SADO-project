import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronRight, Plus, Store } from "lucide-react";
import { Logo } from "@/components/logo";
import { accessibleBy, requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logout } from "../(auth)/actions";

export const metadata: Metadata = { title: "Vos boutiques" };

export default async function StoresPage() {
  const user = await requireUser();
  const stores = await prisma.store.findMany({ where: accessibleBy(user.id), orderBy: { createdAt: "asc" } });
  if (stores.length === 0) redirect("/dashboard/new");
  if (stores.length === 1) redirect(`/dashboard/${stores[0]!.id}`);

  return (
    <main className="min-h-screen bg-canvas">
      <header className="mx-auto flex h-20 max-w-5xl items-center justify-between px-6">
        <Logo href="/dashboard" />
        <form action={logout}>
          <button className="text-sm font-semibold text-slate-500 hover:text-ink">Se déconnecter</button>
        </form>
      </header>
      <section className="mx-auto max-w-xl px-6 py-16">
        <div className="card p-6">
          <div className="flex items-center justify-between gap-4">
            <h1 className="text-2xl font-extrabold">Vos boutiques</h1>
            <Link href="/dashboard/new" className="btn-primary">
              <Plus size={16} /> Nouvelle boutique
            </Link>
          </div>
          <ul className="mt-6 divide-y divide-slate-100">
            {stores.map((store) => (
              <li key={store.id}>
                <Link href={`/dashboard/${store.id}`} className="flex items-center gap-4 rounded-xl px-2 py-4 hover:bg-slate-50">
                  <span className="grid h-11 w-11 place-items-center rounded-xl text-white" style={{ background: store.color }}>
                    <Store size={20} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-bold">{store.name}</span>
                    <span className="block truncate text-sm text-slate-500">/s/{store.slug}</span>
                  </span>
                  <ChevronRight size={18} className="text-slate-400" />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </main>
  );
}
