"use client";

import { useActionState } from "react";
import { Field, FormError, SubmitButton } from "@/components/form";
import type { FormState } from "@/lib/forms";
import { PAYOUT_PROVIDERS } from "@/lib/payments";
import { requestWithdrawal, savePayoutMethod } from "./actions";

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
  const [state, action] = useActionState<FormState, FormData>(requestWithdrawal.bind(null, storeId), {});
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
      <SubmitButton className="btn-primary w-full">Demander le retrait</SubmitButton>
      {state.success && <p className="text-sm font-semibold text-emerald-600">{state.success}</p>}
    </form>
  );
}
