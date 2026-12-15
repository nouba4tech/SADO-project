"use client";

import { useActionState } from "react";
import { Field, FormError, SubmitButton } from "@/components/form";
import type { FormState } from "@/lib/forms";
import { changePassword, requestPasswordReset, resetPassword, updateName } from "./password-actions";

function Success({ message }: { message?: string }) {
  return message ? <p role="status" className="text-sm font-semibold text-emerald-600">{message}</p> : null;
}

export function ForgotPasswordForm() {
  const [state, action] = useActionState<FormState, FormData>(requestPasswordReset, {});
  return (
    <form action={action} className="space-y-5" noValidate>
      <FormError message={state.error} />
      <Field label="Adresse e-mail" name="email" type="email" autoComplete="email" required defaultValue={state.values?.email} error={state.fieldErrors?.email} />
      <SubmitButton>Recevoir le lien</SubmitButton>
      <Success message={state.success} />
    </form>
  );
}

export function ResetPasswordForm({ token }: { token: string }) {
  const [state, action] = useActionState<FormState, FormData>(resetPassword.bind(null, token), {});
  return (
    <form action={action} className="space-y-5" noValidate>
      <FormError message={state.error} />
      <Field label="Nouveau mot de passe" name="password" type="password" autoComplete="new-password" required hint="8 caractères minimum." error={state.fieldErrors?.password} />
      <SubmitButton>Enregistrer</SubmitButton>
    </form>
  );
}

export function NameForm({ name }: { name: string }) {
  const [state, action] = useActionState<FormState, FormData>(updateName, {});
  return (
    <form key={name} action={action} className="space-y-4" noValidate>
      <Field label="Nom complet" name="name" required autoComplete="name" maxLength={80} defaultValue={name} error={state.fieldErrors?.name} />
      <SubmitButton className="btn-primary">Enregistrer</SubmitButton>
      <Success message={state.success} />
    </form>
  );
}

export function ChangePasswordForm() {
  const [state, action] = useActionState<FormState, FormData>(changePassword, {});
  return (
    <form action={action} className="space-y-4" noValidate>
      <FormError message={state.error} />
      <Field label="Mot de passe actuel" name="current" type="password" required autoComplete="current-password" error={state.fieldErrors?.current} />
      <Field label="Nouveau mot de passe" name="password" type="password" required autoComplete="new-password" hint="8 caractères minimum." error={state.fieldErrors?.password} />
      <SubmitButton className="btn-primary">Changer le mot de passe</SubmitButton>
      <Success message={state.success} />
    </form>
  );
}
