"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Field, FormError, SubmitButton } from "@/components/form";
import type { FormState } from "@/lib/forms";
import { register } from "../actions";

export function RegisterForm() {
  const [state, action] = useActionState<FormState, FormData>(register, {});
  return (
    <form action={action} className="space-y-5" noValidate>
      <FormError message={state.error} />
      <Field
        label="Nom complet"
        name="name"
        autoComplete="name"
        placeholder="Ex : Mahamat Abakar"
        required
        defaultValue={state.values?.name}
        error={state.fieldErrors?.name}
      />
      <Field
        label="Adresse e-mail"
        name="email"
        type="email"
        autoComplete="email"
        placeholder="vous@exemple.com"
        required
        defaultValue={state.values?.email}
        error={state.fieldErrors?.email}
      />
      <Field
        label="Mot de passe"
        name="password"
        type="password"
        autoComplete="new-password"
        placeholder="8 caractères minimum"
        required
        error={state.fieldErrors?.password}
      />
      <SubmitButton>Créer mon compte</SubmitButton>
      <p className="text-center text-xs text-slate-500">
        En créant un compte, vous acceptez les{" "}
        <Link href="/conditions" target="_blank" className="font-semibold underline">conditions d&apos;utilisation</Link> et la{" "}
        <Link href="/confidentialite" target="_blank" className="font-semibold underline">politique de confidentialité</Link>.
      </p>
    </form>
  );
}
