import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { formatPercent, getCommissionPercent } from "@/lib/commission";
import { RegisterForm } from "./register-form";

export const metadata: Metadata = { title: "Créer un compte" };

export default async function RegisterPage() {
  if (await getCurrentUser()) redirect("/dashboard");

  return (
    <>
      <h1 className="text-3xl font-extrabold tracking-tight">Créez votre compte</h1>
      <p className="mt-2 text-slate-500">Gratuit. SADO prélève seulement {formatPercent(await getCommissionPercent())} sur chaque vente.</p>
      <div className="mt-8">
        <RegisterForm />
      </div>
      <p className="mt-8 text-center text-sm text-slate-500">
        Déjà inscrit ?{" "}
        <Link href="/login" className="font-bold text-brand hover:underline">
          Se connecter
        </Link>
      </p>
    </>
  );
}
