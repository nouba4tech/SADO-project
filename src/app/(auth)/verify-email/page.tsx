import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser, needsEmailCheck } from "@/lib/auth";
import { logout } from "../actions";
import { VerifyEmailForm } from "../code-forms";

export const metadata: Metadata = { title: "Confirmer mon adresse", robots: { index: false } };

export default async function VerifyEmailPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!needsEmailCheck(user)) redirect("/dashboard");
  return (
    <>
      <h1 className="text-3xl font-extrabold tracking-tight">Confirmez votre adresse</h1>
      <p className="mt-2 text-slate-500">
        Entrez le code à 6 chiffres envoyé à <strong className="text-ink">{user.email}</strong>.
      </p>
      <div className="mt-8">
        <VerifyEmailForm />
      </div>
      <form action={logout} className="mt-8 text-center">
        <button className="text-sm font-semibold text-slate-500 hover:text-ink hover:underline">Utiliser un autre compte</button>
      </form>
    </>
  );
}
