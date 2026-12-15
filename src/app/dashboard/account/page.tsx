import type { Metadata } from "next";
import { Logo } from "@/components/logo";
import { PageHeader } from "@/components/dashboard-ui";
import { requireUser } from "@/lib/auth";
import { ChangePasswordForm, NameForm } from "../../(auth)/password-forms";

export const metadata: Metadata = { title: "Mon compte" };

export default async function AccountPage() {
  const user = await requireUser();
  return (
    <main className="min-h-screen bg-canvas">
      <header className="mx-auto flex h-20 max-w-xl items-center px-6">
        <Logo href="/dashboard" />
      </header>
      <div className="mx-auto max-w-xl space-y-6 px-6 pb-16">
        <PageHeader title="Mon compte" description={user.email} back={{ href: "/dashboard", label: "Tableau de bord" }} />
        <section className="card p-6">
          <h2 className="mb-4 text-lg font-bold">Profil</h2>
          <NameForm name={user.name} />
        </section>
        <section className="card p-6">
          <h2 className="mb-4 text-lg font-bold">Mot de passe</h2>
          <ChangePasswordForm />
        </section>
      </div>
    </main>
  );
}
