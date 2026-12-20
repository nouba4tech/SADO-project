"use client";

import Link from "next/link";
import { useActionState, useState, useTransition } from "react";
import { BadgePercent, CreditCard, Loader2, Lock, Smartphone, X } from "lucide-react";
import { Field, FormError, SubmitButton } from "@/components/form";
import { CountrySelect } from "@/components/country-select";
import type { CountryOptions } from "@/lib/countries";
import { formatFCFA, formatMoney } from "@/lib/format";
import { CARD, dialCode, methodsFor, paymentMethodLabel, quote, type Rates } from "@/lib/payments";
import { checkPromoCode, startCheckout, type CheckoutState } from "./actions";
import { textOn } from "@/lib/storefront";

type Props = {
  productId: string;
  pricingType: "FIXED" | "FREE" | "PAY_WHAT_YOU_WANT";
  price: number;
  minPrice: number | null;
  ctaLabel: string;
  color: string;
  countries: CountryOptions;
  defaultCountry: string;
  rates: Rates;
  card: boolean;
  source?: string;
  promo?: string;
};

const METHOD_TONE: Record<string, string> = {
  AIRTEL_MONEY: "bg-red-50 text-red-600",
  MOOV_MONEY: "bg-sky-50 text-sky-600",
  ORANGE_MONEY: "bg-orange-50 text-orange-600",
  MTN_MONEY: "bg-yellow-50 text-yellow-700",
};

const prefix = (country: string) => (dialCode(country) ? `+${dialCode(country)} ` : "+");

export function CheckoutForm({ productId, pricingType, price, minPrice, ctaLabel, color, countries, defaultCountry, rates, card, source, promo }: Props) {
  const [state, action] = useActionState<CheckoutState, FormData>(startCheckout.bind(null, productId), {});
  const v = state.values ?? {};
  const errors = state.fieldErrors ?? {};
  const [amount, setAmount] = useState(v.amount ?? (pricingType === "PAY_WHAT_YOU_WANT" ? String(price || minPrice || "") : ""));
  const [country, setCountry] = useState(v.country ?? defaultCountry);
  const [phone, setPhone] = useState(v.phone ?? prefix(defaultCountry));
  const [chosen, setMethod] = useState(v.paymentMethod ?? "");
  const methods = methodsFor(country, rates, card);
  const method = methods.find((m) => m.id === chosen)?.id ?? methods[0]?.id ?? "";
  const changeCountry = (next: string) => {
    // L'indicatif suit le pays, sauf si un numéro est déjà saisi.
    if (phone.replace(/\D/g, "").length <= 4) setPhone(prefix(next));
    setCountry(next);
  };

  // Code promo : la réduction affichée est recalculée par le serveur à la commande.
  const [code, setCode] = useState(promo ?? "");
  const [applied, setApplied] = useState<{ code: string; discount: number } | null>(null);
  const [promoError, setPromoError] = useState<string | null>(null);
  const [checking, startChecking] = useTransition();
  const applyPromo = () =>
    startChecking(async () => {
      const result = await checkPromoCode(productId, code);
      setPromoError(result.error ?? null);
      setApplied(result.code ? { code: result.code, discount: result.discount ?? 0 } : null);
    });

  const due = pricingType === "FREE" ? 0 : pricingType === "FIXED" ? price - (applied?.discount ?? 0) : Number(amount.replace(/\D/g, "")) || 0;
  const needsPayment = due > 0;
  const charge = quote(due, country, method, rates);
  const local = needsPayment && Boolean(method) && !["XAF", "XOF"].includes(charge.currency);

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
        <CountrySelect countries={countries} value={country} onChange={changeCountry} error={errors.country} />
        <Field
          label={needsPayment && method && method !== CARD ? "Numéro Mobile Money" : "Téléphone"}
          name="phone"
          type="tel"
          required
          autoComplete="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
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

      {pricingType === "FIXED" && (
        <section>
          <input type="hidden" name="promoCode" value={applied?.code ?? code} />
          {applied ? (
            <p className="flex items-center gap-2 rounded-xl bg-emerald-50 px-3.5 py-2.5 text-sm font-semibold text-emerald-700">
              <BadgePercent size={18} /> Code {applied.code} appliqué
              <button
                type="button"
                onClick={() => {
                  setApplied(null);
                  setCode("");
                }}
                className="ml-auto"
                aria-label="Retirer le code promo"
              >
                <X size={16} />
              </button>
            </p>
          ) : (
            <>
              <label className="label" htmlFor="promo">
                Code promo <span className="font-normal text-slate-500">(facultatif)</span>
              </label>
              <div className="flex items-end gap-2">
                <input
                  id="promo"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key !== "Enter") return;
                    e.preventDefault();
                    if (code.trim()) applyPromo();
                  }}
                  maxLength={40}
                  autoComplete="off"
                  className="field uppercase"
                />
                <button type="button" onClick={applyPromo} disabled={checking || !code.trim()} className="btn-outline h-[42px]">
                  {checking && <Loader2 size={16} className="animate-spin" />} Appliquer
                </button>
              </div>
            </>
          )}
          {!applied && (promoError ?? errors.promoCode) && <p className="mt-1.5 text-xs font-medium text-flame">{promoError ?? errors.promoCode}</p>}
        </section>
      )}

      {needsPayment && (
        <section className="space-y-3">
          <h2 className="text-lg font-bold">Moyen de paiement</h2>
          <div className="space-y-2">
            {methods.length === 0 && <p className="rounded-xl bg-sun-50 px-4 py-3 text-sm text-amber-800">Le paiement depuis ce pays n&apos;est pas encore disponible.</p>}
            {methods.map((m) => {
              const Icon = m.id === CARD ? CreditCard : Smartphone;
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
                  <span className={`grid h-10 w-10 place-items-center rounded-xl ${METHOD_TONE[m.id] ?? "bg-brand-50 text-brand"}`}>
                    <Icon size={18} />
                  </span>
                  <span className="flex-1">
                    <span className="block text-sm font-bold">{m.label}</span>
                    {m.id === CARD && <span className="block text-xs text-slate-500">Visa, Mastercard</span>}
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
        {(needsPayment || applied) && (
          <div className="mb-2 space-y-1 text-sm text-slate-600">
            <p className="flex justify-between">
              <span>Prix</span> <span>{formatFCFA(applied ? price : due)}</span>
            </p>
            {applied && (
              <p className="flex justify-between text-emerald-700">
                <span>Réduction</span> <span>-{formatFCFA(applied.discount)}</span>
              </p>
            )}
            {needsPayment && method && (
              <p className="flex justify-between">
                <span>Frais {paymentMethodLabel(method)}</span> <span>{formatFCFA(charge.fee)}</span>
              </p>
            )}
          </div>
        )}
        <div className="flex items-center justify-between text-base font-extrabold">
          <span>Total à payer</span>
          <span>{due > 0 ? formatFCFA(method ? charge.fcfa : due) : "Gratuit"}</span>
        </div>
        {local && <p className="mt-1 text-right text-sm font-semibold text-slate-600">soit {formatMoney(charge.amount, charge.currency)}</p>}
      </div>

      <SubmitButton
        className="flex w-full items-center justify-center gap-2 rounded-2xl px-6 py-4 text-base font-bold text-white transition hover:opacity-90 disabled:opacity-60"
        style={{ background: color, color: textOn(color) }}
      >
        {needsPayment ? `Payer ${method ? formatMoney(charge.amount, charge.currency) : formatFCFA(due)}` : ctaLabel === "Acheter" ? "Obtenir gratuitement" : ctaLabel}
      </SubmitButton>

      <p className="flex items-center justify-center gap-1.5 text-xs text-slate-500">
        <Lock size={12} /> Paiement sécurisé par SaDo. Vos données ne sont jamais revendues.
      </p>
      <p className="text-center text-xs text-slate-500">
        En commandant, vous acceptez les{" "}
        <Link href="/conditions-de-vente" target="_blank" className="font-semibold underline">conditions de vente</Link> et la{" "}
        <Link href="/confidentialite" target="_blank" className="font-semibold underline">politique de confidentialité</Link>.
      </p>
    </form>
  );
}
