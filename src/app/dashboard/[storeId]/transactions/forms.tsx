"use client";

import { useActionState, useState } from "react";
import { CountrySelect } from "@/components/country-select";
import { Field, FormError, SubmitButton } from "@/components/form";
import type { FormState } from "@/lib/forms";
import type { CountryOptions } from "@/lib/countries";
import { dialCode, payoutCurrency, payoutOperators } from "@/lib/payments";
import { requestWithdrawal, savePayoutMethod, type WithdrawState } from "./actions";

export function PayoutForm({ storeId, countries, country: saved = "TD", provider, phone }: { storeId: string; countries: CountryOptions; country?: string; provider?: string; phone?: string }) {
  const [state, action] = useActionState<FormState, FormData>(savePayoutMethod.bind(null, storeId), {});
  const [country, setCountry] = useState(saved);
  const [number, setNumber] = useState(phone ?? `+${dialCode(saved)} `);
  const changeCountry = (next: string) => {
    setCountry(next);
    setNumber(`+${dialCode(next)} `);
  };
  const exchange = !["XAF", "XOF"].includes(payoutCurrency(country));
  return (
    <form key={JSON.stringify([state.values, provider, phone])} action={action} className="space-y-4" noValidate>
      <CountrySelect countries={countries} value={country} onChange={changeCountry} />
      <label className="label">
        Opérateur
        <select key={country} name="provider" defaultValue={state.values?.provider ?? provider} className="field">
          {payoutOperators(country).map((p) => (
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
        value={number}
        onChange={(e) => setNumber(e.target.value)}
        error={state.fieldErrors?.phone}
        hint="Vérifiez bien : vos retraits sont envoyés à ce numéro."
      />
      {exchange && <p className="text-xs text-slate-500">Vous recevez vos gains en {payoutCurrency(country)}, au taux du jour moins 3 % de frais de change.</p>}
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
          Code envoyé à <strong className="text-ink">{state.codeSent}</strong> pour retirer <strong className="text-ink">{state.values?.amount} FCFA</strong>
          {state.received && <> (vous recevrez environ {state.received})</>}.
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
