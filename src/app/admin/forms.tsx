"use client";

import { useActionState } from "react";
import { Field, FormError, SubmitButton } from "@/components/form";
import type { FormState } from "@/lib/forms";
import { LEGAL_FIELDS, type LegalInfo } from "@/lib/legal-fields";
import { rejectKyc, saveCommission, saveLegal, suspendStore } from "./actions";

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

export function LegalForm({ info }: { info: LegalInfo }) {
  const [state, action] = useActionState<FormState, FormData>(saveLegal, {});
  return (
    <form key={JSON.stringify(info)} action={action} className="space-y-4" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        {LEGAL_FIELDS.map((f) => (
          <Field key={f.id} label={f.label} name={f.id} maxLength={200} placeholder={f.placeholder} defaultValue={info[f.id]} />
        ))}
      </div>
      <SubmitButton className="btn-primary">Enregistrer</SubmitButton>
      {state.success && <p className="text-sm font-semibold text-emerald-600">{state.success}</p>}
    </form>
  );
}

export function SuspendForm({ storeId }: { storeId: string }) {
  const [state, action] = useActionState<FormState, FormData>(suspendStore.bind(null, storeId), {});
  return (
    <details className="text-xs">
      <summary className="cursor-pointer font-semibold text-slate-500 hover:text-flame">Suspendre</summary>
      <form action={action} className="mt-2 space-y-2" noValidate>
        <FormError message={state.error} />
        <Field label="Motif" name="reason" required maxLength={200} error={state.fieldErrors?.reason} />
        <SubmitButton className="btn-outline text-flame">Suspendre la boutique</SubmitButton>
      </form>
    </details>
  );
}

export function RejectKycForm({ id }: { id: string }) {
  const [state, action] = useActionState<FormState, FormData>(rejectKyc.bind(null, id), {});
  return (
    <form action={action} className="space-y-3 border-t border-slate-100 pt-5" noValidate>
      <FormError message={state.error} />
      <Field label="Motif du refus" name="reason" required maxLength={200} placeholder="Ex : photo floue, visage différent" error={state.fieldErrors?.reason} />
      <SubmitButton className="btn-outline text-flame">Refuser</SubmitButton>
    </form>
  );
}
