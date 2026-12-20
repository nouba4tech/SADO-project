"use client";

import { useActionState, useEffect, useState } from "react";
import { AlertTriangle, ExternalLink, Loader2 } from "lucide-react";
import { Field, FormError, SubmitButton } from "@/components/form";
import type { FormState } from "@/lib/forms";
import { CountrySelect } from "@/components/country-select";
import type { CountryOptions } from "@/lib/countries";
import { formatMoney } from "@/lib/format";
import { CARD, methodsFor, paymentMethodLabel, quote, type Rates } from "@/lib/payments";
import { confirmOtp, refreshPayment, retryPayment } from "./actions";
import { textOn } from "@/lib/storefront";

type Choice = {
  token: string;
  total: number;
  color: string;
  provider: string;
  phone: string;
  country: string;
  countries: CountryOptions;
  rates: Rates;
  card: boolean;
};

type Props = Choice & {
  payment: { id: string; pending: boolean; action: string | null; ussd: string | null; url: string | null; error: string | null } | null;
};

const buttonClass = "flex w-full items-center justify-center gap-2 rounded-2xl px-6 py-4 text-base font-bold text-white transition hover:opacity-90 disabled:opacity-60";

export function PaymentPanel({ payment, ...choice }: Props) {
  const { token, color, provider, phone } = choice;
  const pending = payment?.pending ?? false;
  const [slow, setSlow] = useState(false);
  const [offline, setOffline] = useState(false);

  // Suit le paiement jusqu'à son résultat, un appel à la fois.
  useEffect(() => {
    if (!pending) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const slowTimer = setTimeout(() => setSlow(true), 125_000);
    const tick = async () => {
      try {
        await refreshPayment(token);
        setOffline(false);
      } catch {
        setOffline(true);
      }
      if (!stopped) timer = setTimeout(tick, 4000);
    };
    timer = setTimeout(tick, 3000);
    return () => {
      stopped = true;
      clearTimeout(timer);
      clearTimeout(slowTimer);
      setSlow(false);
    };
  }, [pending, payment?.id, token]);

  return (
    <div className="space-y-5">
      {pending && payment && (
        <div className="rounded-2xl bg-slate-50 p-5 text-center text-sm" role="status">
          <Loader2 size={30} className="mx-auto animate-spin" style={{ color }} />
          {payment.action === "otp" ? (
            <OtpForm token={token} color={color} ussd={payment.ussd} />
          ) : payment.action === "redirect" && payment.url ? (
            <>
              <p className="my-4">{provider === CARD ? "Terminez le paiement par carte sur la page sécurisée." : "Terminez le paiement sur la page de votre opérateur."}</p>
              <a href={payment.url} className={buttonClass} style={{ background: color, color: textOn(color) }}>
                <ExternalLink size={18} /> Continuer
              </a>
            </>
          ) : (
            <>
              <p className="mt-4 text-base font-bold">Validez sur votre téléphone</p>
              <p className="mt-1 text-slate-600">
                Une demande {paymentMethodLabel(provider)} est envoyée au <strong>{phone}</strong>. Entrez votre code secret pour confirmer.
              </p>
              {payment.ussd && (
                <p className="mt-3 text-slate-600">
                  Rien reçu ? Composez <strong>{payment.ussd}</strong>.
                </p>
              )}
            </>
          )}
          <p className="mt-4 text-xs text-slate-500">{offline ? "Connexion perdue, nouvel essai…" : "Cette page se met à jour toute seule. Ne la fermez pas."}</p>
        </div>
      )}

      {!pending && payment && (
        <div className="flex items-start gap-3 rounded-2xl border border-flame/20 bg-flame-50 p-4 text-sm text-flame" role="alert">
          <AlertTriangle size={18} className="mt-0.5 shrink-0" />
          <p>{payment.error ?? "Le paiement n'a pas abouti."}</p>
        </div>
      )}

      {(!pending || slow || provider === CARD) && <RetryForm {...choice} again={payment !== null} />}
    </div>
  );
}

function OtpForm({ token, color, ussd }: { token: string; color: string; ussd: string | null }) {
  const [state, action] = useActionState<FormState, FormData>(confirmOtp.bind(null, token), {});
  return (
    <form action={action} className="mt-4 space-y-4 text-left" noValidate>
      <FormError message={state.error} />
      <Field label="Code de confirmation" name="otp" inputMode="numeric" autoComplete="one-time-code" required hint={ussd ? `Composez ${ussd} pour obtenir le code.` : "Le code vous a été envoyé par SMS."} />
      <SubmitButton className={buttonClass} style={{ background: color, color: textOn(color) }}>
        Valider le paiement
      </SubmitButton>
    </form>
  );
}

function RetryForm({ token, total, color, provider, phone, country: initial, countries, rates, card, again }: Choice & { again: boolean }) {
  const [state, action] = useActionState<FormState, FormData>(retryPayment.bind(null, token), {});
  const [chosen, setChosen] = useState(provider);
  const [country, setCountry] = useState(initial);
  const methods = methodsFor(country, rates, card);
  const method = methods.find((m) => m.id === chosen)?.id ?? methods[0]?.id;
  const due = quote(total, country, method, rates);
  return (
    <form key={JSON.stringify(state.values ?? null)} action={action} className="space-y-4" noValidate>
      <FormError message={state.error} />
      <CountrySelect countries={countries} value={country} onChange={setCountry} />
      <label className="label">
        Moyen de paiement
        <select name="provider" value={method} onChange={(e) => setChosen(e.target.value)} className="field">
          {methods.map((m) => (
            <option key={m.id} value={m.id}>
              {m.label}
            </option>
          ))}
        </select>
      </label>
      {method !== CARD && <Field label="Numéro qui paie" name="phone" type="tel" required defaultValue={state.values?.phone ?? phone} />}
      {method ? (
        <SubmitButton className={buttonClass} style={{ background: color, color: textOn(color) }}>
          {again ? "Réessayer" : "Payer"} · {formatMoney(due.amount, due.currency)}
        </SubmitButton>
      ) : (
        <p className="text-sm text-amber-800">Le paiement depuis ce pays n&apos;est pas encore disponible.</p>
      )}
    </form>
  );
}
