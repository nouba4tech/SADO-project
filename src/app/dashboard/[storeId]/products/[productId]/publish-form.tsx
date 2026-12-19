"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ArrowLeft, Loader2, Rocket } from "lucide-react";
import { FormError } from "@/components/form";
import { setProductStatus } from "../actions";

// Étape 4 : le vendeur confirme ses droits sur le contenu, puis met en vente.
export function PublishForm({ storeId, productId, ready }: { storeId: string; productId: string; ready: boolean }) {
  const router = useRouter();
  const base = `/dashboard/${storeId}/products/${productId}`;
  const [accepted, setAccepted] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  return (
    <div className="space-y-5">
      <FormError message={error} />
      <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-slate-200 p-4 text-sm">
        <input type="checkbox" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-brand" />
        <span>
          Je suis l&apos;auteur de ce contenu ou j&apos;ai le droit de le vendre, et il respecte les{" "}
          <Link href="/conditions" target="_blank" className="font-semibold text-brand underline">
            conditions de SADO
          </Link>
          .
        </span>
      </label>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5">
        <Link href={`${base}/assistant?step=3`} className="btn-outline">
          <ArrowLeft size={16} /> Retour
        </Link>
        <div className="flex flex-wrap gap-3">
          <Link href={base} className="btn-outline">
            Garder en brouillon
          </Link>
          <button
            type="button"
            disabled={pending || !accepted || !ready}
            className="btn-primary px-6 py-3"
            onClick={() =>
              start(async () => {
                const result = await setProductStatus(storeId, productId, true);
                if (result.error) setError(result.error);
                else router.push(`${base}?published=1`);
              })
            }
          >
            {pending ? <Loader2 size={18} className="animate-spin" /> : <Rocket size={18} />} Publier
          </button>
        </div>
      </div>
    </div>
  );
}
