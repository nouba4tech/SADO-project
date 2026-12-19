"use client";

import { useActionState } from "react";
import { ActionButton } from "@/components/action-button";
import { Field, FormError, SubmitButton } from "@/components/form";
import type { FormState } from "@/lib/forms";
import { confirmIdentity, resendLoginCode, resendVerifyCode, sendConfirmCode, verifyEmail, verifyLogin } from "./actions";

export function CodeField({ error, hint, autoFocus }: { error?: string; hint?: string; autoFocus?: boolean }) {
  return <Field label="Code" name="code" required inputMode="text" autoComplete="one-time-code" maxLength={20} autoFocus={autoFocus} placeholder="123456" error={error} hint={hint} />;
}

const resendClass = "text-sm font-bold text-brand hover:underline";

export function VerifyLoginForm({ next, byEmail, recovery }: { next: string | null; byEmail: boolean; recovery: boolean }) {
  const [state, action] = useActionState<FormState, FormData>(verifyLogin.bind(null, next), {});
  return (
    <div className="space-y-5">
      <form action={action} className="space-y-5" noValidate>
        <FormError message={state.error} />
        <CodeField autoFocus error={state.fieldErrors?.code} hint={recovery ? "Plus accès ? Entrez un de vos codes de secours." : "Valable 10 minutes."} />
        <SubmitButton>Continuer</SubmitButton>
      </form>
      {byEmail && <ActionButton action={resendLoginCode} className={resendClass}>Renvoyer le code</ActionButton>}
    </div>
  );
}

export function VerifyEmailForm() {
  const [state, action] = useActionState<FormState, FormData>(verifyEmail, {});
  return (
    <div className="space-y-5">
      <form action={action} className="space-y-5" noValidate>
        <FormError message={state.error} />
        <CodeField autoFocus error={state.fieldErrors?.code} />
        <SubmitButton>Confirmer mon adresse</SubmitButton>
      </form>
      <ActionButton action={resendVerifyCode} className={resendClass}>Renvoyer le code</ActionButton>
    </div>
  );
}

export function ConfirmForm({ next, method }: { next: string | null; method: "APP" | "EMAIL" | null }) {
  const [state, action] = useActionState<FormState, FormData>(confirmIdentity.bind(null, next), {});
  return (
    <div className="space-y-5">
      {method === "EMAIL" && <ActionButton action={sendConfirmCode} className="btn-outline">Recevoir un code par e-mail</ActionButton>}
      <form action={action} className="space-y-5" noValidate>
        <FormError message={state.error} />
        <Field label="Mot de passe" name="password" type="password" required autoComplete="current-password" error={state.fieldErrors?.password} />
        {method && <CodeField error={state.fieldErrors?.code} hint={method === "APP" ? "Code de votre application, ou code de secours." : "Code reçu par e-mail, ou code de secours."} />}
        <SubmitButton>Confirmer</SubmitButton>
      </form>
    </div>
  );
}
