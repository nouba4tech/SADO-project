import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Connexion" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  if (await getCurrentUser()) redirect("/dashboard");
  const { next, reset } = await searchParams;

  return (
    <>
      <h1 className="text-3xl font-extrabold tracking-tight">Bon retour 👋</h1>
      <p className="mt-2 text-slate-500">Connectez-vous pour gérer votre boutique SADO.</p>
      {reset === "1" && <p role="status" className="mt-6 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700">Mot de passe modifié. Connectez-vous.</p>}
      <div className="mt-8">
        <LoginForm next={typeof next === "string" ? next : undefined} />
      </div>
      <p className="mt-4 text-center text-sm">
        <Link href="/forgot-password" className="font-semibold text-slate-500 hover:text-ink hover:underline">
          Mot de passe oublié ?
        </Link>
      </p>
      <p className="mt-8 text-center text-sm text-slate-500">
        Pas encore de compte ?{" "}
        <Link href="/register" className="font-bold text-brand hover:underline">
          Créer ma boutique
        </Link>
      </p>
    </>
  );
}
