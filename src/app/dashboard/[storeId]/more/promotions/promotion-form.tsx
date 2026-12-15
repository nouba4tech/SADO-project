"use client";

import { useActionState } from "react";
import { Field, FormError, SubmitButton } from "@/components/form";
import type { FormState } from "@/lib/forms";
import { createPromotion } from "./actions";

export function PromotionForm({ storeId, products }: { storeId: string; products: { id: string; name: string }[] }) {
  const [state, action] = useActionState<FormState, FormData>(createPromotion.bind(null, storeId), {});
  const v = state.values ?? {};
  const e = state.fieldErrors ?? {};
  return (
    <form key={JSON.stringify(state.values ?? null)} action={action} className="space-y-4" noValidate>
      <FormError message={state.error} />
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Code" name="code" required maxLength={20} placeholder="RENTREE20" defaultValue={v.code} error={e.code} />
        <label className="label">
          Type
          <select name="type" defaultValue={v.type ?? "PERCENT"} className="field">
            <option value="PERCENT">Pourcentage (%)</option>
            <option value="FIXED">Montant (FCFA)</option>
          </select>
        </label>
        <Field label="Réduction" name="value" required inputMode="numeric" placeholder="20" defaultValue={v.value} error={e.value} />
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Début" name="startsAt" type="date" defaultValue={v.startsAt} error={e.startsAt} hint="Vide : tout de suite" />
        <Field label="Fin" name="endsAt" type="date" defaultValue={v.endsAt} error={e.endsAt} hint="Vide : sans limite" />
        <Field label="Nombre d'utilisations" name="maxUses" inputMode="numeric" defaultValue={v.maxUses} error={e.maxUses} hint="Vide : illimité" />
      </div>
      <label className="label">
        Produit
        <select name="productId" defaultValue={v.productId ?? ""} className="field">
          <option value="">Tous les produits à prix fixe</option>
          {products.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
        {e.productId && <span className="mt-1.5 block text-xs font-medium text-flame">{e.productId}</span>}
      </label>
      <div className="flex items-center gap-4">
        <SubmitButton className="btn-primary">Créer le code</SubmitButton>
        {state.success && <p className="text-sm font-semibold text-emerald-600">{state.success}</p>}
      </div>
    </form>
  );
}
