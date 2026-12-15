import type { Metadata } from "next";
import Link from "next/link";
import { verifyResetToken } from "@/lib/password-reset";
import { ResetPasswordForm } from "../password-forms";

export const metadata: Metadata = { title: "Nouveau mot de passe", robots: { index: false }, referrer: "no-referrer" };

export default async function ResetPasswordPage({ searchParams }: PageProps<"/reset-password">) {
  const { token } = await searchParams;
  const valid = typeof token === "string" && (await verifyResetToken(token)) !== null;
  return (
    <>
      <h1 className="text-3xl font-extrabold tracking-tight">Nouveau mot de passe</h1>
      {valid ? (
        <div className="mt-8">
          <ResetPasswordForm token={token} />
        </div>
      ) : (
        <p className="mt-4 text-slate-600">
          Ce lien a expiré ou a déjà servi.{" "}
          <Link href="/forgot-password" className="font-bold text-brand hover:underline">Demander un nouveau lien</Link>
        </p>
      )}
    </>
  );
}
