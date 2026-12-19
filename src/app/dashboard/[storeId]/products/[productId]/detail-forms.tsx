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
        <Field label="Bouton d'achat" name="ctaLabel" required maxLength={30} defaultValue={value("ctaLabel")} error={errors.ctaLabel} hint="Ex : Acheter, Je m'inscris, Réserver ma séance." />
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
              {product.slug}. La changer coupe les liens déjà partagés.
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
      <div>
        <h2 className="text-lg font-bold">Description</h2>
        <p className="mt-1 text-sm text-slate-500">C&apos;est elle qui convainc : à qui s&apos;adresse le produit, ce qu&apos;il contient, ce que le client va obtenir.</p>
      </div>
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
        <span className={`mt-1.5 block text-xs ${state.fieldErrors?.description ? "font-medium text-flame" : "text-slate-500"}`}>
          {state.fieldErrors?.description ?? "Les retours à la ligne sont conservés sur la page produit."}
        </span>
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
        <p className="mt-1 text-sm text-slate-500">Proposez un autre produit à vos clients juste après cet achat, quand ils vous font déjà confiance.</p>
      </div>
      <FormError message={state.error} />
      {products.length === 0 ? (
        <p className="rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-500">Ajoutez un deuxième produit à votre boutique pour utiliser cette option.</p>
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
