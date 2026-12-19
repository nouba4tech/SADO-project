"use client";

import { useActionState, useState } from "react";
import { ExternalLink, MessageSquareText } from "lucide-react";
import { Field, FormError } from "@/components/form";
import { updateAfterSale, type ProductFormState } from "../actions";
import { FormFooter } from "./pricing-form";

type Props = {
  storeId: string;
  product: { id: string; type: "DIGITAL" | "SERVICE"; afterSaleAction: "MESSAGE" | "REDIRECT"; afterSaleMessage: string | null; afterSaleUrl: string | null };
  // Présent dans l'assistant (étape précédente).
  back?: string;
};

export function AfterSaleForm({ storeId, product, back }: Props) {
  const [state, action] = useActionState<ProductFormState, FormData>(updateAfterSale.bind(null, storeId, product.id, Boolean(back)), {});
  const v = state.values;
  const [mode, setMode] = useState<"MESSAGE" | "REDIRECT">((v?.afterSaleAction as "MESSAGE" | "REDIRECT") ?? product.afterSaleAction);
  const errors = state.fieldErrors ?? {};

  const options = [
    {
      value: "MESSAGE" as const,
      icon: MessageSquareText,
      label: "Afficher un message",
      description: product.type === "DIGITAL" ? "Avec les fichiers à télécharger" : "Ex : je vous contacte sous 24 h",
    },
    {
      value: "REDIRECT" as const,
      icon: ExternalLink,
      label: "Rediriger vers un lien",
      description: "WhatsApp, Telegram, Calendly…",
    },
  ];

  return (
    <form key={JSON.stringify(v ?? null)} action={action} className="card space-y-5 p-6" noValidate>
      <h2 className="text-lg font-bold">Après le paiement</h2>
      <FormError message={state.error} />

      <div className="grid gap-3 sm:grid-cols-2">
        {options.map((o) => {
          const active = mode === o.value;
          return (
            <label
              key={o.value}
              className={`flex cursor-pointer items-center gap-3 rounded-2xl border p-4 transition ${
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
          hint="Invisible avant l'achat."
        />
      )}

      <FormFooter success={state.success} back={back} />
    </form>
  );
}
