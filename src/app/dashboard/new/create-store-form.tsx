"use client";

import { useActionState, useState } from "react";
import { Field, FormError, SubmitButton } from "@/components/form";
import { slugify } from "@/lib/format";
import { createStore, type StoreFormState } from "../actions";

export function CreateStoreForm({ baseUrl }: { baseUrl: string }) {
  const [state, action] = useActionState<StoreFormState, FormData>(createStore, {});
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const shownSlug = slugTouched ? slug : slugify(name);

  return (
    <form action={action} className="space-y-5" noValidate>
      <FormError message={state.error} />
      <Field
        label="Nom de la boutique"
        name="name"
        placeholder="Ex : Académie numérique"
        required
        maxLength={60}
        value={name}
        onChange={(e) => setName(e.target.value)}
        error={state.fieldErrors?.name}
      />
      <label className="label">
        Adresse de la boutique
        <span className="mt-1.5 flex items-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50 focus-within:border-brand focus-within:ring-4 focus-within:ring-brand-100">
          <span className="whitespace-nowrap pl-3.5 text-sm font-normal text-slate-500">{baseUrl}</span>
          <input
            name="slug"
            className="min-w-0 flex-1 bg-white px-2 py-2.5 text-sm font-normal outline-none"
            placeholder="ma-boutique"
            value={shownSlug}
            onChange={(e) => {
              setSlugTouched(true);
              setSlug(slugify(e.target.value));
            }}
          />
        </span>
        {state.fieldErrors?.slug ? (
          <span className="mt-1.5 block text-xs font-medium text-flame">{state.fieldErrors.slug}</span>
        ) : (
          <span className="mt-1.5 block text-xs font-normal text-slate-500">Lettres, chiffres et tirets uniquement.</span>
        )}
      </label>
      <label className="label">
        Description <span className="font-normal text-slate-400">(facultatif)</span>
        <textarea
          name="description"
          rows={3}
          maxLength={500}
          className="field resize-none"
          placeholder="Ce que vos clients trouveront dans votre boutique."
        />
        {state.fieldErrors?.description && (
          <span className="mt-1.5 block text-xs font-medium text-flame">{state.fieldErrors.description}</span>
        )}
      </label>
      <Field
        label="Numéro WhatsApp"
        name="whatsapp"
        type="tel"
        placeholder="+235 66 00 00 00"
        hint="Facultatif : affiché pour que vos clients puissent vous contacter."
        error={state.fieldErrors?.whatsapp}
      />
      <SubmitButton>Créer ma boutique</SubmitButton>
    </form>
  );
}
