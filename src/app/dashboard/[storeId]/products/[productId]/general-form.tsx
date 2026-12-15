"use client";

import { useActionState } from "react";
import { Field, FormError, SubmitButton } from "@/components/form";
import { updateProductGeneral, type ProductFormState } from "../actions";
import { PricingFields, TypeField, pricingDefaults, type ProductType } from "../product-fields";

type Product = {
  id: string;
  name: string;
  slug: string;
  description: string;
  type: ProductType;
  pricingType: string;
  price: number;
  comparePrice: number | null;
  minPrice: number | null;
  ctaLabel: string;
};

export function GeneralForm({ storeId, storeSlug, product, note }: { storeId: string; storeSlug: string; product: Product; note: string }) {
  const [state, action] = useActionState<ProductFormState, FormData>(updateProductGeneral.bind(null, storeId, product.id), {});
  const errors = state.fieldErrors ?? {};
  // Après une erreur, on réaffiche la saisie ; sinon les valeurs enregistrées.
  const v = state.values;
  const value = (key: keyof Product) => v?.[key] ?? String(product[key] ?? "");

  return (
    <form key={JSON.stringify(v ?? null)} action={action} className="space-y-6" noValidate>
      <FormError message={state.error} />

      <section className="card space-y-5 p-6">
        <h2 className="text-lg font-bold">Informations</h2>
        <Field label="Nom du produit" name="name" required maxLength={120} defaultValue={value("name")} error={errors.name} />
        <Field
          label="Adresse du produit"
          name="slug"
          required
          maxLength={48}
          defaultValue={value("slug")}
          error={errors.slug}
          hint={`Lien de la page : /s/${storeSlug}/${value("slug")}`}
        />
        <label className="label">
          Description
          <textarea
            name="description"
            rows={10}
            maxLength={10000}
            defaultValue={value("description")}
            className="field resize-y leading-relaxed"
            placeholder={"Expliquez ce que contient votre produit, à qui il s'adresse et ce que le client va obtenir.\n\nAstuce : une liste de bénéfices claire aide à vendre."}
          />
          {errors.description ? (
            <span className="mt-1.5 block text-xs font-medium text-flame">{errors.description}</span>
          ) : (
            <span className="mt-1.5 block text-xs font-normal text-slate-500">Les retours à la ligne sont conservés sur la page produit.</span>
          )}
        </label>
        <div>
          <p className="label mb-2">Type</p>
          <TypeField defaultValue={(v?.type as ProductType) ?? product.type} />
        </div>
      </section>

      <section className="card space-y-5 p-6">
        <h2 className="text-lg font-bold">Prix</h2>
        <PricingFields defaults={v ?? pricingDefaults(product)} errors={errors} note={note} />
      </section>

      <section className="card space-y-5 p-6">
        <h2 className="text-lg font-bold">Bouton d&apos;achat</h2>
        <Field
          label="Texte du bouton"
          name="ctaLabel"
          required
          maxLength={30}
          defaultValue={value("ctaLabel")}
          error={errors.ctaLabel}
          hint="Ex : Acheter, Je m'inscris, Réserver ma séance, Télécharger."
        />
      </section>

      <div className="sticky bottom-4 flex items-center justify-end gap-4 rounded-2xl border border-slate-200 bg-white/95 p-3 shadow-lg backdrop-blur">
        {state.success && <p className="text-sm font-semibold text-emerald-600">{state.success}</p>}
        <SubmitButton className="btn-primary">Enregistrer</SubmitButton>
      </div>
    </form>
  );
}
