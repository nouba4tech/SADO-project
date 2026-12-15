import Link from "next/link";
import { Logo } from "@/components/logo";

export default function NotFound() {
  return (
    <main className="grid min-h-screen place-items-center bg-canvas px-6 text-center">
      <div>
        <Logo />
        <h1 className="mt-8 text-3xl font-extrabold tracking-tight">Page introuvable</h1>
        <p className="mt-2 text-slate-600">Cette page n&apos;existe pas, ou vous n&apos;y avez pas accès.</p>
        <Link href="/" className="btn-primary mt-6">Retour à l&apos;accueil</Link>
      </div>
    </main>
  );
}
