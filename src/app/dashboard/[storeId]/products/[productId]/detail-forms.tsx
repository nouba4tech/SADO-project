"use client";

import { useActionState } from "react";
import { Field, FormError } from "@/components/form";
import { updateProductDescription, updateProductDetails, updateProductUpsell, type ProductFormState } from "../actions";
import { TypeField, type ProductType } from "../product-fields";
import { FormFooter } from "./pricing-form";

type Product = { id: string; name: string; slug: string; type: ProductType; ctaLabel: string };

export function DetailsForm({ storeId, product, baseUrl }: { storeId: string; product: Product; baseUrl: string }) {
  const [state, action] = useActionState<ProductFormState, FormData>(updateProductDetails.bind(null, storeId, product.id), {});
  const errors = state.fieldErrors ?? {};
  const v = state.values;
  const value = (key: "name" | "slug" | "ctaLabel") => v?.[key] ?? product[key];
  return (
    <form key={JSON.stringify(v ?? null)} action={action} className="card space-y-5 p-6" noValidate>
      <h2 className="text-lg font-bold">Informations</h2>
      <FormError message={state.error} />
      <Field label="Nom du produit" name="name" required maxLength={120} defaultValue={value("name")} error={errors.name} />
      <div>
        <p className="label mb-2">Type de produit</p>
        <TypeField defaultValue={(v?.type as ProductType) ?? product.type} />
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Bouton d'achat" name="ctaLabel" required maxLength={30} defaultValue={value("ctaLabel")} error={errors.ctaLabel} hint="Ex : Acheter, Réserver" />
        <Field
          label="Adresse du produit"
          name="slug"
          required
          maxLength={48}
          defaultValue={value("slug")}
          error={errors.slug}
          hint={
            <span className="break-words">
              {baseUrl}
              {product.slug}. Changer coupe les anciens liens.
            </span>
          }
        />
      </div>
      <FormFooter success={state.success} />
    </form>
  );
}

export function DescriptionForm({ storeId, productId, description }: { storeId: string; productId: string; description: string }) {
  const [state, action] = useActionState<ProductFormState, FormData>(updateProductDescription.bind(null, storeId, productId), {});
  return (
    <form key={JSON.stringify(state.values ?? null)} action={action} className="card space-y-5 p-6" noValidate>
      <h2 className="text-lg font-bold">Description</h2>
      <label className="block">
        <span className="sr-only">Description du produit</span>
        <textarea
          name="description"
          rows={16}
          maxLength={10000}
          defaultValue={state.values?.description ?? description}
          className="field resize-y leading-relaxed"
          placeholder={"Pour qui ?\n\nCe que vous allez apprendre :\n- …\n- …\n\nCe que vous recevez :"}
        />
        {state.fieldErrors?.description && <span className="mt-1.5 block text-xs font-medium text-flame">{state.fieldErrors.description}</span>}
      </label>
      <FormFooter success={state.success} />
    </form>
  );
}

export function UpsellForm({ storeId, productId, upsellId, products }: { storeId: string; productId: string; upsellId: string | null; products: { id: string; name: string }[] }) {
  const [state, action] = useActionState<ProductFormState, FormData>(updateProductUpsell.bind(null, storeId, productId), {});
  return (
    <form action={action} className="card space-y-5 p-6">
      <div>
        <h2 className="text-lg font-bold">Offre complémentaire</h2>
        <p className="mt-1 text-sm text-slate-500">Proposée juste après l&apos;achat.</p>
      </div>
      <FormError message={state.error} />
      {products.length === 0 ? (
        <p className="rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-500">Il faut un deuxième produit.</p>
      ) : (
        <>
          <label className="label">
            Produit à proposer
            <select key={upsellId} name="upsellId" defaultValue={upsellId ?? ""} className="field">
              <option value="">Aucun</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <FormFooter success={state.success} />
        </>
      )}
    </form>
  );
}
