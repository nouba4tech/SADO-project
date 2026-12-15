"use client";

import { useActionState } from "react";
import { Field, FormError, SubmitButton } from "@/components/form";
import type { FormState } from "@/lib/forms";
import { processWithdrawal, saveCommission } from "./actions";

export function CommissionForm({ percent }: { percent: number }) {
  const [state, action] = useActionState<FormState, FormData>(saveCommission, {});
  return (
    <form key={`${percent}-${state.values?.percent}`} action={action} className="space-y-4" noValidate>
      <Field label="Commission par vente (%)" name="percent" inputMode="decimal" required defaultValue={state.values?.percent ?? String(percent).replace(".", ",")} error={state.fieldErrors?.percent} />
      <SubmitButton className="btn-primary">Enregistrer</SubmitButton>
      {state.success && <p className="text-sm font-semibold text-emerald-600">{state.success}</p>}
    </form>
  );
}

export function WithdrawalForm({ id, summary }: { id: string; summary: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(processWithdrawal.bind(null, id), {});
  return (
    <form
      action={action}
      className="mt-4 space-y-3 border-t border-slate-100 pt-4"
      onSubmit={(event) => {
        const decision = (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value");
        if (decision === "confirm" && !window.confirm(`Confirmer que ${summary} ont bien été envoyés ?`)) event.preventDefault();
      }}
    >
      <FormError message={state.error} />
      <label className="label">
        Référence du transfert, ou motif du refus
        <input name="note" maxLength={200} className="field" />
      </label>
      <div className="flex flex-wrap gap-3">
        <button name="decision" value="confirm" disabled={pending} className="btn-primary">Marquer comme versé</button>
        <button name="decision" value="reject" disabled={pending} className="btn-outline text-flame">Refuser</button>
      </div>
    </form>
  );
}
