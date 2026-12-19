"use client";

import { useActionState, useState } from "react";
import { ArrowRight } from "lucide-react";
import { Field, FormError, SubmitButton } from "@/components/form";
import { slugify } from "@/lib/format";
import { SlugField } from "../[storeId]/settings/forms";
import { createStore, type StoreFormState } from "../actions";

// Un seul champ à remplir : l'adresse se déduit du nom.
export function CreateStoreForm({ baseUrl }: { baseUrl: string }) {
  const [state, action] = useActionState<StoreFormState, FormData>(createStore, {});
  const [name, setName] = useState("");
  const [slug, setSlug] = useState<string | null>(null);

  return (
    <form action={action} className="space-y-5" noValidate>
      <FormError message={state.error} />
      <Field
        label="Nom de la boutique"
        name="name"
        placeholder="Ex : Académie numérique"
        required
        autoFocus
        maxLength={60}
        value={name}
        onChange={(e) => setName(e.target.value)}
        error={state.fieldErrors?.name}
      />
      <SlugField baseUrl={baseUrl} value={slug ?? slugify(name)} onChange={setSlug} error={state.fieldErrors?.slug} />
      <SubmitButton>
        Créer ma boutique <ArrowRight size={18} />
      </SubmitButton>
    </form>
  );
}
