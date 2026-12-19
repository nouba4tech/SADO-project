"use client";

import { useState } from "react";
import { CalendarCheck, FileDown, Gift, HandCoins, Tag } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Field } from "@/components/form";

// Champs partagés entre la création et l'édition d'un produit.

type Option<T extends string> = { value: T; label: string; description: string; icon: LucideIcon };

function ChoiceCards<T extends string>({
  name,
  options,
  value,
  onChange,
}: {
  name: string;
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div className={`grid gap-3 ${options.length === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <label
            key={o.value}
            className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-4 transition ${
              active ? "border-brand bg-brand-50/60 ring-4 ring-brand-100" : "border-slate-200 hover:border-slate-300"
            }`}
          >
            <input type="radio" name={name} value={o.value} checked={active} onChange={() => onChange(o.value)} className="sr-only" />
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
  );
}

export type ProductType = "DIGITAL" | "SERVICE";
export type PricingType = "FIXED" | "FREE" | "PAY_WHAT_YOU_WANT";

export function TypeField({ defaultValue = "DIGITAL", onChange }: { defaultValue?: ProductType; onChange?: (v: ProductType) => void }) {
  const [type, setType] = useState<ProductType>(defaultValue);
  return (
    <ChoiceCards<ProductType>
      name="type"
      value={type}
      onChange={(v) => {
        setType(v);
        onChange?.(v);
      }}
      options={[
        { value: "DIGITAL", label: "Produit digital", description: "Ebook, formation, template… livré automatiquement.", icon: FileDown },
        { value: "SERVICE", label: "Service", description: "Coaching, consultation, prestation sur rendez-vous.", icon: CalendarCheck },
      ]}
    />
  );
}

// Valeurs initiales en texte : soit le produit en base, soit la saisie renvoyée après une erreur.
export type PricingDefaults = Partial<Record<"pricingType" | "price" | "salePrice" | "minPrice", string>>;

export function pricingDefaults(p: { pricingType: string; price: number; comparePrice: number | null; minPrice: number | null }): PricingDefaults {
  const show = (n: number | null) => (n ? String(n) : "");
  // En base, "price" est le prix payé : avec une réduction, le prix de vente affiché est "comparePrice".
  const prices = p.comparePrice ? { price: show(p.comparePrice), salePrice: show(p.price) } : { price: show(p.price), salePrice: "" };
  return { pricingType: p.pricingType, ...prices, minPrice: show(p.minPrice) };
}

const amountProps = { inputMode: "numeric" as const, autoComplete: "off", placeholder: "0" };

export function PricingFields({ defaults, errors, note }: { defaults?: PricingDefaults; errors: Record<string, string>; note: string }) {
  const [pricingType, setPricingType] = useState<PricingType>((defaults?.pricingType as PricingType) || "FIXED");

  return (
    <div className="space-y-5">
      <ChoiceCards<PricingType>
        name="pricingType"
        value={pricingType}
        onChange={setPricingType}
        options={[
          { value: "FIXED", label: "Prix unique", description: "Le même pour tous.", icon: Tag },
          { value: "PAY_WHAT_YOU_WANT", label: "Prix libre", description: "Le client choisit son prix.", icon: HandCoins },
          { value: "FREE", label: "Gratuit", description: "Pour attirer des clients.", icon: Gift },
        ]}
      />

      {pricingType === "FIXED" && (
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Prix de vente (FCFA)" name="price" required defaultValue={defaults?.price} error={errors.price} {...amountProps} />
          <Field
            label="Prix avec réduction (FCFA)"
            name="salePrice"
            defaultValue={defaults?.salePrice}
            error={errors.salePrice}
            hint="Facultatif : c'est le prix payé, le prix de vente s'affiche barré."
            {...amountProps}
          />
        </div>
      )}

      {pricingType === "PAY_WHAT_YOU_WANT" && (
        <div className="grid gap-5 sm:grid-cols-2">
          <Field
            label="Prix minimum (FCFA)"
            name="minPrice"
            defaultValue={defaults?.minPrice}
            error={errors.minPrice}
            hint="0 ou vide : le client peut payer ce qu'il veut."
            {...amountProps}
          />
          <Field
            label="Prix suggéré (FCFA)"
            name="price"
            defaultValue={defaults?.price}
            error={errors.price}
            hint="Prérempli pour le client."
            {...amountProps}
          />
        </div>
      )}

      {pricingType !== "FREE" && (
        <p className="rounded-xl bg-slate-50 px-4 py-3 text-xs text-slate-500">
          {note}
        </p>
      )}
    </div>
  );
}
