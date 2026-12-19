"use client";

import { useActionState, useState, type ReactNode } from "react";
import { Check } from "lucide-react";
import { Field, FormError, SubmitButton } from "@/components/form";
import { slugify } from "@/lib/format";
import { TEMPLATES } from "@/lib/storefront";
import { updateStoreAddress, updateStoreGeneral, updateStoreLook, updateStorePixels, type StoreFormState } from "../../actions";

// Bleu, jaune et rouge SADO, puis quelques couleurs neutres.
const SWATCHES = ["#036BF0", "#FCCA07", "#E40836", "#0F172A", "#059669", "#7C3AED", "#EA580C"];

function Section({ title, description, children }: { title: string; description?: ReactNode; children: ReactNode }) {
  return (
    <section className="card p-6">
      <h2 className="text-lg font-bold">{title}</h2>
      {description && <p className="mt-1 text-sm text-slate-500">{description}</p>}
      <div className="mt-5 space-y-5">{children}</div>
    </section>
  );
}

function SaveBar({ state, label = "Enregistrer" }: { state: StoreFormState; label?: string }) {
  return (
    <div className="flex flex-wrap items-center justify-end gap-4">
      {state.success && (
        <p role="status" className="text-sm font-semibold text-emerald-600">
          {state.success}
        </p>
      )}
      <SubmitButton className="btn-primary">{label}</SubmitButton>
    </div>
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

type General = Record<"name" | "description" | "contactEmail" | "contactPhone" | "whatsapp" | "facebook" | "instagram" | "tiktok" | "linkedin", string> & {
  showReviews: boolean;
  recoveryEmails: boolean;
};

export function GeneralForm({ storeId, store }: { storeId: string; store: General }) {
  const [state, action] = useActionState<StoreFormState, FormData>(updateStoreGeneral.bind(null, storeId), {});
  const errors = state.fieldErrors ?? {};
  const v = state.values;
  const value = (key: Exclude<keyof General, "showReviews" | "recoveryEmails">) => v?.[key] ?? store[key];
  const checked = (key: "showReviews" | "recoveryEmails") => (v ? v[key] === "on" : store[key]);

  return (
    <form key={JSON.stringify(v ?? null)} action={action} className="space-y-6" noValidate>
      <FormError message={state.error} />
      <Section title="Votre boutique">
        <Field label="Nom de la boutique" name="name" required maxLength={60} defaultValue={value("name")} error={errors.name} />
        <label className="label">
          Description
          <textarea
            name="description"
            rows={4}
            maxLength={500}
            defaultValue={value("description")}
            className="field resize-y"
            placeholder="Présentez votre boutique en quelques lignes."
          />
          {errors.description && <span className="mt-1.5 block text-xs font-medium text-flame">{errors.description}</span>}
        </label>
        <Toggle name="showReviews" label="Afficher les avis" description="Les avis clients apparaissent sur vos pages produit." defaultChecked={checked("showReviews")} />
        <Toggle
          name="recoveryEmails"
          label="E-mails de relance"
          description="Relancer automatiquement les paniers abandonnés et les paiements échoués."
          defaultChecked={checked("recoveryEmails")}
        />
      </Section>
      <Section title="Contacts" description="Affichés sur votre boutique pour que vos clients puissent vous joindre.">
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="E-mail" name="contactEmail" type="email" defaultValue={value("contactEmail")} error={errors.contactEmail} />
          <Field label="Téléphone" name="contactPhone" type="tel" placeholder="+235 ..." defaultValue={value("contactPhone")} error={errors.contactPhone} />
          <Field label="WhatsApp" name="whatsapp" type="tel" placeholder="+235 ..." defaultValue={value("whatsapp")} error={errors.whatsapp} />
          <Field label="Facebook" name="facebook" placeholder="https://facebook.com/..." defaultValue={value("facebook")} error={errors.facebook} />
          <Field label="Instagram" name="instagram" placeholder="https://instagram.com/..." defaultValue={value("instagram")} error={errors.instagram} />
          <Field label="TikTok" name="tiktok" placeholder="https://tiktok.com/@..." defaultValue={value("tiktok")} error={errors.tiktok} />
          <Field label="LinkedIn" name="linkedin" placeholder="https://linkedin.com/in/..." defaultValue={value("linkedin")} error={errors.linkedin} />
        </div>
      </Section>
      <SaveBar state={state} />
    </form>
  );
}

// Croquis de chaque modèle, à la couleur choisie.
function TemplateSketch({ id, color }: { id: string; color: string }) {
  const tile = (key: number) => <span key={key} className="h-6 flex-1 rounded bg-slate-200" />;
  return (
    <span className="block h-24 w-full overflow-hidden rounded-lg border border-slate-100 bg-white p-2" aria-hidden>
      {id === "classique" && (
        <span className="flex h-full flex-col gap-1.5">
          <span className="h-2 w-10 rounded" style={{ background: color }} />
          <span className="h-1.5 w-16 rounded bg-slate-200" />
          <span className="flex gap-1.5">{[0, 1, 2].map(tile)}</span>
          <span className="flex gap-1.5">{[0, 1, 2].map(tile)}</span>
        </span>
      )}
      {id === "vitrine" && (
        <span className="flex h-full flex-col gap-1.5">
          <span className="h-9 shrink-0 rounded" style={{ background: color }} />
          <span className="flex gap-1.5">{[0, 1, 2].map(tile)}</span>
        </span>
      )}
      {id === "liens" && (
        <span className="mx-auto flex h-full w-20 flex-col items-center gap-1.5">
          <span className="h-5 w-5 shrink-0 rounded-full" style={{ background: color }} />
          {[0, 1, 2].map((i) => (
            <span key={i} className="h-3 w-full shrink-0 rounded bg-slate-200" />
          ))}
        </span>
      )}
    </span>
  );
}

export function LookForm({ storeId, color: initialColor, template: initialTemplate }: { storeId: string; color: string; template: string }) {
  const [state, action] = useActionState<StoreFormState, FormData>(updateStoreLook.bind(null, storeId), {});
  const [color, setColor] = useState(initialColor.toUpperCase());
  const [template, setTemplate] = useState(initialTemplate);

  return (
    <form action={action} className="space-y-6">
      <FormError message={state.error} />
      <input type="hidden" name="color" value={color} />
      <input type="hidden" name="template" value={template} />
      <Section title="Couleur" description="Elle habille votre boutique : boutons, liens et bannière.">
        <div className="flex flex-wrap items-center gap-3">
          {SWATCHES.map((swatch) => (
            <button
              key={swatch}
              type="button"
              onClick={() => setColor(swatch)}
              className="grid h-10 w-10 place-items-center rounded-full transition hover:scale-105"
              style={{ background: swatch, boxShadow: color === swatch ? `0 0 0 2px white, 0 0 0 4px ${swatch}` : undefined }}
              aria-label={`Couleur ${swatch}`}
              aria-pressed={color === swatch}
            >
              {color === swatch && <Check size={18} className={swatch === "#FCCA07" ? "text-ink" : "text-white"} />}
            </button>
          ))}
          <label className="flex h-10 cursor-pointer items-center gap-2 rounded-full border border-slate-200 pl-1 pr-3 text-sm font-semibold text-slate-600">
            <input type="color" value={color} onChange={(e) => setColor(e.target.value.toUpperCase())} className="h-8 w-8 cursor-pointer rounded-full border-0 bg-transparent p-0" />
            Autre
          </label>
        </div>
      </Section>
      <Section title="Modèle" description="La présentation de votre page d'accueil.">
        <div className="grid gap-4 sm:grid-cols-3">
          {TEMPLATES.map((t) => {
            const active = t.id === template;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTemplate(t.id)}
                aria-pressed={active}
                className={`flex flex-col rounded-2xl border p-3 text-left transition ${active ? "border-brand bg-brand-50/60 ring-4 ring-brand-100" : "border-slate-200 hover:border-slate-300"}`}
              >
                <TemplateSketch id={t.id} color={color} />
                <span className="mt-3 block text-sm font-bold">{t.label}</span>
                <span className="block text-xs text-slate-500">{t.text}</span>
              </button>
            );
          })}
        </div>
      </Section>
      <SaveBar state={state} />
    </form>
  );
}

export function AddressForm({ storeId, slug, baseUrl }: { storeId: string; slug: string; baseUrl: string }) {
  const [state, action] = useActionState<StoreFormState, FormData>(updateStoreAddress.bind(null, storeId), {});
  const [value, setValue] = useState(slug);
  return (
    <form action={action} className="space-y-6" noValidate>
      <FormError message={state.error} />
      <Section title="Adresse de la boutique" description="Si vous la changez, les liens déjà partagés continuent de fonctionner.">
        <SlugField baseUrl={baseUrl} value={value} onChange={setValue} error={state.fieldErrors?.slug} />
      </Section>
      <SaveBar state={state} label="Changer l'adresse" />
    </form>
  );
}

export function SlugField({ baseUrl, value, onChange, error }: { baseUrl: string; value: string; onChange: (slug: string) => void; error?: string }) {
  return (
    <label className="label">
      Adresse
      <span className="mt-1.5 flex items-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50 focus-within:border-brand focus-within:ring-4 focus-within:ring-brand-100">
        <span className="max-w-[55%] truncate pl-3.5 text-sm font-normal text-slate-500">{baseUrl}</span>
        <input
          name="slug"
          className="min-w-0 flex-1 bg-white px-2 py-2.5 text-sm font-normal outline-none"
          placeholder="ma-boutique"
          autoCapitalize="none"
          value={value}
          onChange={(e) => onChange(e.target.value.toLowerCase().replace(/\s/g, "-"))}
          onBlur={(e) => slugify(e.target.value) !== value && onChange(slugify(e.target.value))}
        />
      </span>
      {error ? (
        <span className="mt-1.5 block text-xs font-medium text-flame">{error}</span>
      ) : (
        <span className="mt-1.5 block text-xs font-normal text-slate-500">Lettres, chiffres et tirets uniquement.</span>
      )}
    </label>
  );
}

type Pixels = Record<"facebookPixel" | "googleAnalytics" | "tiktokPixel", string>;

export function PixelsForm({ storeId, pixels }: { storeId: string; pixels: Pixels }) {
  const [state, action] = useActionState<StoreFormState, FormData>(updateStorePixels.bind(null, storeId), {});
  const value = (key: keyof Pixels) => state.values?.[key] ?? pixels[key];
  const errors = state.fieldErrors ?? {};
  const props = { autoComplete: "off", spellCheck: false };
  return (
    <form key={JSON.stringify(state.values ?? null)} action={action} className="space-y-6" noValidate>
      <FormError message={state.error} />
      <Section
        title="Pixels de suivi"
        description="Mesurez vos publicités : visites, produits vus, commandes commencées et ventes sont signalés automatiquement. Collez seulement l'identifiant, sans code."
      >
        <Field label="Pixel Meta (Facebook et Instagram)" name="facebookPixel" inputMode="numeric" placeholder="123456789012345" defaultValue={value("facebookPixel")} error={errors.facebookPixel} {...props} />
        <Field label="Google Analytics" name="googleAnalytics" placeholder="G-XXXXXXXXXX" defaultValue={value("googleAnalytics")} error={errors.googleAnalytics} {...props} />
        <Field label="Pixel TikTok" name="tiktokPixel" placeholder="C4XXXXXXXXXXXXXXXXXX" defaultValue={value("tiktokPixel")} error={errors.tiktokPixel} {...props} />
        <p className="rounded-xl bg-slate-50 px-4 py-3 text-xs text-slate-500">
          Le nom, l&apos;e-mail et le téléphone de vos clients ne sont jamais transmis à ces outils. Les ventes en mode test ne sont pas signalées.
        </p>
      </Section>
      <SaveBar state={state} />
    </form>
  );
}
