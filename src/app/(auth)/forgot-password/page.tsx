import type { Metadata } from "next";
import Link from "next/link";
import { ForgotPasswordForm } from "../password-forms";

export const metadata: Metadata = { title: "Mot de passe oublié" };

export default function ForgotPasswordPage() {
  return (
    <>
      <h1 className="text-3xl font-extrabold tracking-tight">Mot de passe oublié</h1>
      <p className="mt-2 text-slate-500">Recevez un lien par e-mail pour en choisir un nouveau.</p>
      <div className="mt-8">
        <ForgotPasswordForm />
      </div>
      <p className="mt-8 text-center text-sm">
        <Link href="/login" className="font-bold text-brand hover:underline">Retour à la connexion</Link>
      </p>
    </>
  );
}
