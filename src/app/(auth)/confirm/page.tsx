import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { safeNext } from "@/lib/links";
import { ConfirmForm } from "../code-forms";

export const metadata: Metadata = { title: "Confirmez votre identité", robots: { index: false } };

export default async function ConfirmPage({ searchParams }: PageProps<"/confirm">) {
  const user = await requireUser();
  const { next } = await searchParams;
  return (
    <>
      <h1 className="text-3xl font-extrabold tracking-tight">C&apos;est bien vous ?</h1>
      <p className="mt-2 text-slate-500">Cette action est sensible. Confirmez votre identité, puis recommencez-la.</p>
      <div className="mt-8">
        <ConfirmForm next={safeNext(next)} method={user.twoFactor} />
      </div>
    </>
  );
}
