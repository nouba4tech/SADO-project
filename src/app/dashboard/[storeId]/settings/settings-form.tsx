"use client";

import { useActionState, useState, type ReactNode } from "react";
import { Check } from "lucide-react";
import { Field, FormError, SubmitButton } from "@/components/form";
import { updateStoreSettings, type StoreFormState } from "../../actions";

type StoreSettings = {
  id: string;
  name: string;
  slug: string;
  description: string;
  color: string;
  contactEmail: string;
  contactPhone: string;
  whatsapp: string;
  facebook: string;
  instagram: string;
  tiktok: string;
  linkedin: string;
  showReviews: boolean;
  recoveryEmails: boolean;
};

// Bleu, jaune et rouge SADO, puis quelques couleurs neutres.
const SWATCHES = ["#036BF0", "#FCCA07", "#E40836", "#0F172A", "#059669", "#7C3AED", "#EA580C"];

function Section({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <section className="card p-6">
      <h2 className="text-lg font-bold">{title}</h2>
      {description && <p className="mt-1 text-sm text-slate-500">{description}</p>}
      <div className="mt-5 space-y-5">{children}</div>
    </section>
  );
}

function Toggle({ name, label, description, defaultChecked }: { name: string; label: string; description: string; defaultChecked: boolean }) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4">
      <span>
        <span className="block text-sm font-semibold">{label}</span>
        <span className="block text-sm text-slate-500">{description}</span>
      </span>
      <input type="checkbox" name={name} defaultChecked={defaultChecked} className="peer sr-only" />
      <span className="relative mt-0.5 h-6 w-11 shrink-0 rounded-full bg-slate-200 transition peer-checked:bg-brand peer-focus-visible:ring-4 peer-focus-visible:ring-brand-100 after:absolute after:left-0.5 after:top-0.5 after:h-5 after:w-5 after:rounded-full after:bg-white after:shadow after:transition peer-checked:after:translate-x-5" />
    </label>
  );
}

export function SettingsForm({ store }: { store: StoreSettings }) {
  const [state, action] = useActionState<StoreFormState, FormData>(updateStoreSettings.bind(null, store.id), {});
  const [color, setColor] = useState(store.color.toUpperCase());
  const errors = state.fieldErrors ?? {};

  return (
    <form action={action} className="mt-6 space-y-6" noValidate>
      <FormError message={state.error} />

      <Section title="Informations générales">
        <Field label="Nom de la boutique" name="name" required maxLength={60} defaultValue={store.name} error={errors.name} />
        <div>
          <p className="label">Adresse de la boutique</p>
          <p className="mt-1.5 rounded-xl bg-slate-50 px-3.5 py-2.5 text-sm text-slate-600">/s/{store.slug}</p>
        </div>
        <label className="label">
          Description
          <textarea
            name="description"
            rows={4}
            maxLength={500}
            defaultValue={store.description}
            className="field resize-y"
            placeholder="Présentez votre boutique en quelques lignes."
          />
          {errors.description && <span className="mt-1.5 block text-xs font-medium text-flame">{errors.description}</span>}
        </label>
      </Section>

      <Section title="Apparence" description="Cette couleur sert de thème à votre boutique (boutons, liens).">
        <input type="hidden" name="color" value={color} />
        <div className="flex flex-wrap items-center gap-3">
          {SWATCHES.map((swatch) => (
            <button
              key={swatch}
              type="button"
              onClick={() => setColor(swatch)}
              className="grid h-10 w-10 place-items-center rounded-full ring-offset-2 transition hover:scale-105"
              style={{ background: swatch, boxShadow: color === swatch ? `0 0 0 2px white, 0 0 0 4px ${swatch}` : undefined }}
              aria-label={`Couleur ${swatch}`}
            >
              {color === swatch && <Check size={18} className={swatch === "#FCCA07" ? "text-ink" : "text-white"} />}
            </button>
          ))}
          <label className="flex h-10 cursor-pointer items-center gap-2 rounded-full border border-slate-200 pl-1 pr-3 text-sm font-semibold text-slate-600">
            <input
              type="color"
              value={color}
              onChange={(e) => setColor(e.target.value.toUpperCase())}
              className="h-8 w-8 cursor-pointer rounded-full border-0 bg-transparent p-0"
            />
            Autre
          </label>
        </div>
        {errors.color && <p className="text-xs font-medium text-flame">{errors.color}</p>}
        <Toggle name="showReviews" label="Afficher les avis" description="Les avis clients apparaissent sur vos pages produit." defaultChecked={store.showReviews} />
        <Toggle
          name="recoveryEmails"
          label="E-mails de relance"
          description="Relancer automatiquement les paniers abandonnés et les paiements échoués."
          defaultChecked={store.recoveryEmails}
        />
      </Section>

      <Section title="Contacts" description="Affichés sur votre boutique pour que vos clients puissent vous joindre.">
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="E-mail" name="contactEmail" type="email" defaultValue={store.contactEmail} error={errors.contactEmail} />
          <Field label="Téléphone" name="contactPhone" type="tel" placeholder="+235 ..." defaultValue={store.contactPhone} error={errors.contactPhone} />
          <Field label="WhatsApp" name="whatsapp" type="tel" placeholder="+235 ..." defaultValue={store.whatsapp} error={errors.whatsapp} />
          <Field label="Facebook" name="facebook" placeholder="https://facebook.com/..." defaultValue={store.facebook} error={errors.facebook} />
          <Field label="Instagram" name="instagram" placeholder="https://instagram.com/..." defaultValue={store.instagram} error={errors.instagram} />
          <Field label="TikTok" name="tiktok" placeholder="https://tiktok.com/@..." defaultValue={store.tiktok} error={errors.tiktok} />
          <Field label="LinkedIn" name="linkedin" placeholder="https://linkedin.com/in/..." defaultValue={store.linkedin} error={errors.linkedin} />
        </div>
      </Section>

      <div className="sticky bottom-4 flex items-center justify-end gap-4 rounded-2xl border border-slate-200 bg-white/95 p-3 shadow-lg backdrop-blur">
        {state.success && <p className="text-sm font-semibold text-emerald-600">{state.success}</p>}
        <SubmitButton className="btn-primary">Enregistrer les modifications</SubmitButton>
      </div>
    </form>
  );
}
