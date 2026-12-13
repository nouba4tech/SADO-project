"use client";

import { useActionState, useState } from "react";
import { CreditCard, Lock, Smartphone } from "lucide-react";
import { Field, FormError, SubmitButton } from "@/components/form";
import { formatFCFA } from "@/lib/format";
import { PAYMENT_METHODS } from "@/lib/payments";
import { startCheckout, type CheckoutState } from "./actions";

type Props = {
  productId: string;
  pricingType: "FIXED" | "FREE" | "PAY_WHAT_YOU_WANT";
  price: number;
  minPrice: number | null;
  ctaLabel: string;
  color: string;
  source?: string;
};

const METHOD_STYLE: Record<string, { icon: typeof Smartphone; tone: string }> = {
  AIRTEL_MONEY: { icon: Smartphone, tone: "bg-red-50 text-red-600" },
  MOOV_MONEY: { icon: Smartphone, tone: "bg-sky-50 text-sky-600" },
  CARD: { icon: CreditCard, tone: "bg-slate-100 text-slate-600" },
};

export function CheckoutForm({ productId, pricingType, price, minPrice, ctaLabel, color, source }: Props) {
  const [state, action] = useActionState<CheckoutState, FormData>(startCheckout.bind(null, productId), {});
  const v = state.values ?? {};
  const errors = state.fieldErrors ?? {};
  const [amount, setAmount] = useState(v.amount ?? (pricingType === "PAY_WHAT_YOU_WANT" ? String(price || minPrice || "") : ""));
  const [method, setMethod] = useState(v.paymentMethod ?? "AIRTEL_MONEY");

  const due = pricingType === "FREE" ? 0 : pricingType === "FIXED" ? price : Number(amount.replace(/\D/g, "")) || 0;
  const needsPayment = due > 0;

  return (
    <form key={JSON.stringify(state.values ?? null)} action={action} className="space-y-6" noValidate>
      <FormError message={state.error} />
      {source && <input type="hidden" name="source" value={source} />}

      <section className="space-y-4">
        <h2 className="text-lg font-bold">Vos coordonnées</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Prénom" name="firstName" required autoComplete="given-name" defaultValue={v.firstName} error={errors.firstName} />
          <Field label="Nom" name="lastName" required autoComplete="family-name" defaultValue={v.lastName} error={errors.lastName} />
        </div>
        <Field
          label="E-mail"
          name="email"
          type="email"
          required
          autoComplete="email"
          defaultValue={v.email}
          error={errors.email}
          hint="Votre lien d'accès au produit y sera associé."
        />
        <Field
          label="Téléphone"
          name="phone"
          type="tel"
          required
          autoComplete="tel"
          placeholder="+235 66 00 00 00"
          defaultValue={v.phone ?? "+235 "}
          error={errors.phone}
        />
      </section>

      {pricingType === "PAY_WHAT_YOU_WANT" && (
        <section className="space-y-2">
          <h2 className="text-lg font-bold">Votre prix</h2>
          <Field
            label="Montant (FCFA)"
            name="amount"
            inputMode="numeric"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            error={errors.amount}
            hint={minPrice ? `Minimum ${formatFCFA(minPrice)}.` : "Payez ce que vous voulez, même 0."}
          />
        </section>
      )}

      {needsPayment && (
        <section className="space-y-3">
          <h2 className="text-lg font-bold">Moyen de paiement</h2>
          <div className="space-y-2">
            {PAYMENT_METHODS.map((m) => {
              const style = METHOD_STYLE[m.id];
              const active = method === m.id;
              return (
                <label
                  key={m.id}
                  className={`flex cursor-pointer items-center gap-3 rounded-2xl border p-4 transition ${
                    active ? "border-transparent ring-2" : "border-slate-200 hover:border-slate-300"
                  }`}
                  style={active ? { ["--tw-ring-color" as string]: color } : undefined}
                >
                  <input type="radio" name="paymentMethod" value={m.id} checked={active} onChange={() => setMethod(m.id)} className="sr-only" />
                  <span className={`grid h-10 w-10 place-items-center rounded-xl ${style.tone}`}>
                    <style.icon size={18} />
                  </span>
                  <span className="flex-1">
                    <span className="block text-sm font-bold">{m.label}</span>
                    <span className="block text-xs text-slate-500">{m.hint}</span>
                  </span>
                  <span
                    className={`h-5 w-5 rounded-full border-2 ${active ? "border-[6px]" : "border-slate-300"}`}
                    style={active ? { borderColor: color } : undefined}
                  />
                </label>
              );
            })}
          </div>
          {errors.paymentMethod && <p className="text-xs font-medium text-flame">{errors.paymentMethod}</p>}
        </section>
      )}

      <div className="rounded-2xl bg-slate-50 p-4">
        <div className="flex items-center justify-between text-base font-extrabold">
          <span>Total à payer</span>
          <span>{due > 0 ? formatFCFA(due) : "Gratuit"}</span>
        </div>
      </div>

      <SubmitButton
        className="flex w-full items-center justify-center gap-2 rounded-2xl px-6 py-4 text-base font-bold text-white transition hover:opacity-90 disabled:opacity-60"
        style={{ background: color }}
      >
        {needsPayment ? `Payer ${formatFCFA(due)}` : ctaLabel === "Acheter" ? "Obtenir gratuitement" : ctaLabel}
      </SubmitButton>

      <p className="flex items-center justify-center gap-1.5 text-xs text-slate-500">
        <Lock size={12} /> Paiement sécurisé par SADO. Vos données ne sont jamais revendues.
      </p>
    </form>
  );
}
