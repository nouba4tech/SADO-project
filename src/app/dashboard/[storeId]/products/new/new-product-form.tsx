"use client";

import { useActionState } from "react";
import { ArrowRight } from "lucide-react";
import { Field, FormError, SubmitButton } from "@/components/form";
import { createProduct, type ProductFormState } from "../actions";
import { PricingFields, TypeField } from "../product-fields";

export function NewProductForm({ storeId, note }: { storeId: string; note: string }) {
  const [state, action] = useActionState<ProductFormState, FormData>(createProduct.bind(null, storeId), {});
  const errors = state.fieldErrors ?? {};
  const values = state.values ?? {};

  return (
    <form key={JSON.stringify(values)} action={action} className="mt-6 space-y-6" noValidate>
      <FormError message={state.error} />

      <section className="card space-y-5 p-6">
        <div>
          <h2 className="text-lg font-bold">1. Que vendez-vous ?</h2>
          <p className="mt-1 text-sm text-slate-500">Vous pourrez tout modifier ensuite.</p>
        </div>
        <TypeField defaultValue={values.type === "SERVICE" ? "SERVICE" : "DIGITAL"} />
        <Field label="Nom du produit" name="name" required maxLength={120} placeholder="Ex : Guide complet du e-commerce au Tchad" defaultValue={values.name} error={errors.name} autoFocus />
      </section>

      <section className="card space-y-5 p-6">
        <h2 className="text-lg font-bold">2. Fixez votre prix</h2>
        <PricingFields defaults={values} errors={errors} note={note} />
      </section>

      <div className="flex justify-end">
        <SubmitButton className="btn-primary px-6 py-3">
          Créer le produit <ArrowRight size={18} />
        </SubmitButton>
      </div>
    </form>
  );
}
