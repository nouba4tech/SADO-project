import Link from "next/link";
import { ArrowLeft, Check } from "lucide-react";

const STEPS = ["Produit", "Prix", "Livraison", "Publication"];

// En-tête de l'assistant de création : où l'on en est, et retour aux étapes déjà faites.
export function AssistantHeader({ storeId, productId, step }: { storeId: string; productId?: string; step: number }) {
  return (
    <div>
      <Link href={`/dashboard/${storeId}/products`} className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 hover:text-ink">
        <ArrowLeft size={16} /> Produits
      </Link>
      <h1 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-3xl">Nouveau produit</h1>
      <ol className="mt-6 grid grid-cols-4 gap-2">
        {STEPS.map((label, i) => {
          const n = i + 1;
          const done = n < step;
          const content = (
            <>
              <span className={`block h-1.5 rounded-full ${n <= step ? "bg-brand" : "bg-slate-200"}`} />
              <span className={`mt-2 flex items-center gap-1.5 text-xs font-bold sm:text-sm ${n === step ? "text-brand" : done ? "text-ink" : "text-slate-400"}`}>
                {done ? <Check size={14} className="hidden text-emerald-600 sm:block" /> : <span className="hidden sm:inline">{n}.</span>}
                <span className="truncate">{label}</span>
              </span>
            </>
          );
          return (
            <li key={label} aria-current={n === step ? "step" : undefined} className="min-w-0">
              {done && productId ? (
                <Link href={`/dashboard/${storeId}/products/${productId}/assistant?step=${n}`} className="block">
                  {content}
                </Link>
              ) : (
                content
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
