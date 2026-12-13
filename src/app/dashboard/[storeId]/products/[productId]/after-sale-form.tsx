"use client";

import { useActionState, useState } from "react";
import { ExternalLink, MessageSquareText } from "lucide-react";
import { Field, FormError, SubmitButton } from "@/components/form";
import { updateAfterSale, type ProductFormState } from "../actions";

type Props = {
  storeId: string;
  product: { id: string; type: "DIGITAL" | "SERVICE"; afterSaleAction: "MESSAGE" | "REDIRECT"; afterSaleMessage: string | null; afterSaleUrl: string | null };
};

export function AfterSaleForm({ storeId, product }: Props) {
  const [state, action] = useActionState<ProductFormState, FormData>(updateAfterSale.bind(null, storeId, product.id), {});
  const v = state.values;
  const [mode, setMode] = useState<"MESSAGE" | "REDIRECT">((v?.afterSaleAction as "MESSAGE" | "REDIRECT") ?? product.afterSaleAction);
  const errors = state.fieldErrors ?? {};

  const options = [
    {
      value: "MESSAGE" as const,
      icon: MessageSquareText,
      label: "Afficher un message",
      description: product.type === "DIGITAL" ? "Les fichiers sont téléchargeables juste en dessous." : "Ex : « Je vous contacte sous 24 h sur WhatsApp. »",
    },
    {
      value: "REDIRECT" as const,
      icon: ExternalLink,
      label: "Rediriger vers un lien",
      description: "Groupe WhatsApp/Telegram, plateforme de cours, Calendly…",
    },
  ];

  return (
    <form key={JSON.stringify(v ?? null)} action={action} className="card space-y-5 p-6" noValidate>
      <div>
        <h2 className="text-lg font-bold">Après le paiement</h2>
        <p className="mt-1 text-sm text-slate-500">
          Ce que voit le client une fois le paiement confirmé. Il reçoit aussi un e-mail avec son lien d&apos;accès.
        </p>
      </div>
      <FormError message={state.error} />

      <div className="grid gap-3 sm:grid-cols-2">
        {options.map((o) => {
          const active = mode === o.value;
          return (
            <label
              key={o.value}
              className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-4 transition ${
                active ? "border-brand bg-brand-50/60 ring-4 ring-brand-100" : "border-slate-200 hover:border-slate-300"
              }`}
            >
              <input type="radio" name="afterSaleAction" value={o.value} checked={active} onChange={() => setMode(o.value)} className="sr-only" />
              <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${active ? "bg-brand text-white" : "bg-slate-100 text-slate-500"}`}>
                <o.icon size={18} />
              </span>
              <span>
                <span className="block text-sm font-bold">{o.label}</span>
                <span className="block text-xs text-slate-500">{o.description}</span>
              </span>
            </label>
          );
        })}
      </div>

      {mode === "MESSAGE" ? (
        <label className="label">
          Message de remerciement
          <textarea
            name="afterSaleMessage"
            rows={5}
            maxLength={2000}
            defaultValue={v?.afterSaleMessage ?? product.afterSaleMessage ?? ""}
            className="field resize-y"
            placeholder="Merci pour votre achat ! Voici comment bien démarrer…"
          />
          {errors.afterSaleMessage && <span className="mt-1.5 block text-xs font-medium text-flame">{errors.afterSaleMessage}</span>}
        </label>
      ) : (
        <Field
          label="Lien d'accès"
          name="afterSaleUrl"
          type="url"
          required
          placeholder="https://…"
          defaultValue={v?.afterSaleUrl ?? product.afterSaleUrl ?? ""}
          error={errors.afterSaleUrl}
          hint="Le client est envoyé vers ce lien juste après le paiement. Il n'est jamais visible avant l'achat."
        />
      )}

      <div className="flex items-center justify-end gap-4">
        {state.success && <p className="text-sm font-semibold text-emerald-600">{state.success}</p>}
        <SubmitButton className="btn-primary">Enregistrer</SubmitButton>
      </div>
    </form>
  );
}
