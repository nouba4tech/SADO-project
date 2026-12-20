"use client";

import { useActionState } from "react";
import { Field, FormError, SubmitButton } from "@/components/form";
import type { FormState } from "@/lib/forms";
import { PAYOUT_PROVIDERS } from "@/lib/payments";
import { requestWithdrawal, savePayoutMethod, type WithdrawState } from "./actions";

export function PayoutForm({ storeId, provider, phone }: { storeId: string; provider?: string; phone?: string }) {
  const [state, action] = useActionState<FormState, FormData>(savePayoutMethod.bind(null, storeId), {});
  return (
    <form key={JSON.stringify([state.values, provider, phone])} action={action} className="space-y-4" noValidate>
      <label className="label">
        Opérateur
        <select name="provider" defaultValue={state.values?.provider ?? provider ?? PAYOUT_PROVIDERS[0].id} className="field">
          {PAYOUT_PROVIDERS.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
        </select>
      </label>
      <Field
        label="Numéro"
        name="phone"
        type="tel"
        required
        placeholder="+235 66 00 00 00"
        defaultValue={state.values?.phone ?? phone ?? "+235 "}
        error={state.fieldErrors?.phone}
        hint="Vérifiez bien : vos retraits sont envoyés à ce numéro."
      />
      <SubmitButton className="btn-outline w-full">Enregistrer</SubmitButton>
      {state.success && <p className="text-sm font-semibold text-emerald-600">{state.success}</p>}
    </form>
  );
}

export function WithdrawForm({ storeId, min }: { storeId: string; min: string }) {
  const [state, action, pending] = useActionState<WithdrawState, FormData>(requestWithdrawal.bind(null, storeId), {});
  if (state.codeSent) {
    return (
      <form action={action} className="space-y-4" noValidate>
        <FormError message={state.error} />
        <p className="text-sm text-slate-600">
          Code envoyé à <strong className="text-ink">{state.codeSent}</strong> pour retirer <strong className="text-ink">{state.values?.amount} FCFA</strong>.
        </p>
        <input type="hidden" name="amount" value={state.values?.amount ?? ""} />
        <Field label="Code à 5 chiffres" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={5} autoFocus placeholder="12345" error={state.fieldErrors?.code} hint="Valable 10 minutes. Regardez aussi vos spams." />
        <button name="intent" value="confirm" disabled={pending} className="btn-primary w-full">Confirmer le retrait</button>
        <button name="intent" value="send" disabled={pending} className="text-sm font-bold text-brand hover:underline">Renvoyer un code</button>
      </form>
    );
  }
  return (
    <form action={action} className="space-y-4" noValidate>
      <FormError message={state.error} />
      <Field
        label="Montant à retirer (FCFA)"
        name="amount"
        inputMode="numeric"
        required
        defaultValue={state.values?.amount}
        error={state.fieldErrors?.amount}
        hint={`Minimum ${min}.`}
      />
      <SubmitButton className="btn-primary w-full">Recevoir mon code</SubmitButton>
      {state.success && <p className="text-sm font-semibold text-emerald-600">{state.success}</p>}
    </form>
  );
}
