"use client";

import { useActionState } from "react";
import { Field, SubmitButton } from "@/components/form";
import type { FormState } from "@/lib/forms";
import { addMember } from "./actions";

export function MemberForm({ storeId }: { storeId: string }) {
  const [state, action] = useActionState<FormState, FormData>(addMember.bind(null, storeId), {});
  return (
    <form action={action} className="space-y-4" noValidate>
      <Field
        label="Adresse e-mail de la personne"
        name="email"
        type="email"
        required
        defaultValue={state.values?.email}
        error={state.fieldErrors?.email}
        hint="Elle doit déjà avoir un compte SADO."
      />
      <div className="flex items-center gap-4">
        <SubmitButton className="btn-primary">Ajouter</SubmitButton>
        {state.success && <p className="text-sm font-semibold text-emerald-600">{state.success}</p>}
      </div>
    </form>
  );
}
