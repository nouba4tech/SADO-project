import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { safeNext } from "@/lib/links";
import { loginCodeMethod, readPendingLogin } from "@/lib/session";
import { VerifyLoginForm } from "../../code-forms";

export const metadata: Metadata = { title: "Code de connexion", robots: { index: false } };

export default async function VerifyLoginPage({ searchParams }: PageProps<"/login/verify">) {
  const user = await readPendingLogin();
  if (!user) redirect("/login");
  const { next } = await searchParams;
  const byEmail = loginCodeMethod(user) === "EMAIL";
  return (
    <>
      <h1 className="text-3xl font-extrabold tracking-tight">Vérification</h1>
      <p className="mt-2 text-slate-500">
        {byEmail ? "Entrez le code à 6 chiffres que nous venons d'envoyer à votre adresse e-mail. Pensez à regarder vos spams." : "Entrez le code à 6 chiffres affiché par votre application d'authentification."}
      </p>
      <div className="mt-8">
        <VerifyLoginForm next={safeNext(next)} byEmail={byEmail} recovery={user.twoFactor !== null} />
      </div>
      <p className="mt-8 text-center text-sm">
        <Link href="/login" className="font-bold text-brand hover:underline">Retour à la connexion</Link>
      </p>
    </>
  );
}
