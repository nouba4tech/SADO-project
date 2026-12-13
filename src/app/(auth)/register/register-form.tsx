"use client";

import { useActionState } from "react";
import { Field, FormError, SubmitButton } from "@/components/form";
import { register, type AuthState } from "../actions";

export function RegisterForm() {
  const [state, action] = useActionState<AuthState, FormData>(register, {});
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
    </form>
  );
}
