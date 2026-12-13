import { CheckCircle2 } from "lucide-react";
import { Logo } from "@/components/logo";

const points = [
  "Boutique en ligne prête en 2 minutes",
  "Paiement par Airtel Money, Moov Money et carte",
  "Livraison automatique de vos fichiers",
  "Retraits rapides sur votre Mobile Money",
];

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="grid min-h-screen lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <aside className="relative hidden overflow-hidden bg-brand p-12 text-white lg:flex lg:flex-col">
        <div className="absolute -right-24 -top-24 h-72 w-72 rounded-[56px] bg-white/10 rotate-12" />
        <div className="absolute -bottom-20 -left-16 h-64 w-64 rounded-full bg-brand-700/60" />
        <div className="absolute right-16 top-1/2 h-14 w-14 rounded-xl bg-flame" />
        <div className="absolute right-32 top-[calc(50%+56px)] h-10 w-10 rounded-lg bg-sun" />

        <div className="relative inline-flex w-fit rounded-2xl bg-white px-4 py-2">
          <Logo />
        </div>
        <div className="relative mt-auto max-w-md">
          <h2 className="text-4xl font-extrabold leading-tight">
            Transformez votre savoir en revenus, depuis le Tchad.
          </h2>
          <ul className="mt-8 space-y-3 text-white/90">
            {points.map((point) => (
              <li key={point} className="flex items-center gap-3">
                <CheckCircle2 size={20} className="shrink-0 text-sun" />
                {point}
              </li>
            ))}
          </ul>
        </div>
      </aside>

      <section className="flex flex-col px-6 py-8 sm:px-12">
        <div className="lg:hidden">
          <Logo />
        </div>
        <div className="mx-auto my-auto w-full max-w-md py-10">{children}</div>
      </section>
    </main>
  );
}
