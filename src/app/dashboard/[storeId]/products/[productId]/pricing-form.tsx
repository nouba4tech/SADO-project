"use client";

import Link from "next/link";
import { useActionState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { FormError, SubmitButton } from "@/components/form";
import { updateProductPricing, type ProductFormState } from "../actions";
import { PricingFields, pricingDefaults } from "../product-fields";

type Pricing = { pricingType: string; price: number; comparePrice: number | null; minPrice: number | null };

// back : présent dans l'assistant (étape précédente).
export function PricingForm({ storeId, productId, pricing, note, back }: { storeId: string; productId: string; pricing: Pricing; note: string; back?: string }) {
  const [state, action] = useActionState<ProductFormState, FormData>(updateProductPricing.bind(null, storeId, productId, Boolean(back)), {});
  return (
    <form key={JSON.stringify(state.values ?? null)} action={action} className="card space-y-5 p-6" noValidate>
      <h2 className="text-lg font-bold">Prix</h2>
      <FormError message={state.error} />
      <PricingFields defaults={state.values ?? pricingDefaults(pricing)} errors={state.fieldErrors ?? {}} note={note} />
      <FormFooter success={state.success} back={back} />
    </form>
  );
}

export function FormFooter({ success, back }: { success?: string; back?: string }) {
  if (back) {
    return (
      <div className="flex items-center justify-between gap-4 border-t border-slate-100 pt-5">
        <Link href={back} className="btn-outline">
          <ArrowLeft size={16} /> Retour
        </Link>
        <SubmitButton className="btn-primary px-6 py-3">
          Continuer <ArrowRight size={18} />
        </SubmitButton>
      </div>
    );
  }
  return (
    <div className="flex items-center justify-end gap-4">
      {success && (
        <p role="status" className="text-sm font-semibold text-emerald-600">
          {success}
        </p>
      )}
      <SubmitButton className="btn-primary">Enregistrer</SubmitButton>
    </div>
  );
}
