import type { Metadata } from "next";
import { Logo } from "@/components/logo";
import { accessibleBy, requireUser } from "@/lib/auth";
import { appUrl } from "@/lib/app-url";
import { prisma } from "@/lib/prisma";
import { CreateStoreForm } from "./create-store-form";

export const metadata: Metadata = { title: "Créer ma boutique" };

export default async function NewStorePage() {
  const user = await requireUser();
  const hasStore = (await prisma.store.count({ where: accessibleBy(user.id) })) > 0;

  return (
    <main className="min-h-screen bg-white">
      <header className="mx-auto flex h-20 max-w-5xl items-center px-6">
        <Logo href="/dashboard" />
      </header>
      <section className="mx-auto max-w-xl px-6 pb-16 pt-6">
        <p className="text-sm font-bold uppercase tracking-widest text-brand">
          {hasStore ? "Nouvelle boutique" : `Bienvenue ${user.name.split(" ")[0]} !`}
        </p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight">Créez votre boutique</h1>
        <div className="card mt-8 p-6 sm:p-8">
          <CreateStoreForm baseUrl={`${appUrl().replace(/^https?:\/\//, "")}/s/`} />
        </div>
      </section>
    </main>
  );
}
