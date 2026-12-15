"use client";

import { useActionState } from "react";
import { Field, FormError, SubmitButton } from "@/components/form";
import type { FormState } from "@/lib/forms";
import { login } from "../actions";

export function LoginForm({ next }: { next?: string }) {
  const [state, action] = useActionState<FormState, FormData>(login, {});
  return (
    <form action={action} className="space-y-5" noValidate>
      <FormError message={state.error} />
      {next && <input type="hidden" name="next" value={next} />}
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
        autoComplete="current-password"
        placeholder="Votre mot de passe"
        required
        error={state.fieldErrors?.password}
      />
      <SubmitButton>Se connecter</SubmitButton>
    </form>
  );
}
