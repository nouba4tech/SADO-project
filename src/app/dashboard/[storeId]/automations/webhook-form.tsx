"use client";

import { useActionState } from "react";
import { Field, FormError, SubmitButton } from "@/components/form";
import type { FormState } from "@/lib/forms";
import { WEBHOOK_EVENTS } from "@/lib/webhook-events";
import { createWebhook } from "./actions";

export function WebhookForm({ storeId, products }: { storeId: string; products: { id: string; name: string }[] }) {
  const [state, action] = useActionState<FormState, FormData>(createWebhook.bind(null, storeId), {});
  const v = state.values ?? {};
  const e = state.fieldErrors ?? {};
  return (
    <form key={JSON.stringify(state.values ?? null)} action={action} className="space-y-4" noValidate>
      <FormError message={state.error} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nom" name="name" required maxLength={60} placeholder="Ventes vers Google Sheets" defaultValue={v.name} error={e.name} />
        <Field label="Adresse (URL)" name="url" type="url" required placeholder="https://hook.make.com/..." defaultValue={v.url} error={e.url} />
        <label className="label">
          Événement
          <select name="event" defaultValue={v.event ?? WEBHOOK_EVENTS[0].id} className="field">
            {WEBHOOK_EVENTS.map((event) => (
              <option key={event.id} value={event.id}>
                {event.label}
              </option>
            ))}
          </select>
        </label>
        <label className="label">
          Produit
          <select name="productId" defaultValue={v.productId ?? ""} className="field">
            <option value="">Tous les produits</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="flex items-center gap-4">
        <SubmitButton className="btn-primary">Créer le webhook</SubmitButton>
        {state.success && <p className="text-sm font-semibold text-emerald-600">{state.success}</p>}
      </div>
    </form>
  );
}
