"use client";

import { useActionState } from "react";
import { Field, SubmitButton } from "@/components/form";
import type { FormState } from "@/lib/forms";
import { saveCommission } from "./actions";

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
