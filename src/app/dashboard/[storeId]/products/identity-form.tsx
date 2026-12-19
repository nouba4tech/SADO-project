"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition, type FormEvent } from "react";
import { ArrowRight, ImagePlus, Loader2, X } from "lucide-react";
import { Field, FormError } from "@/components/form";
import { UPLOAD_RULES } from "@/lib/uploads";
import { checkFile, uploadFile } from "./[productId]/upload";
import { saveProductIdentity, setProductCover, type ProductFormState } from "./actions";
import { TypeField, type ProductType } from "./product-fields";

type Draft = { id: string; name: string; type: ProductType; description: string; coverUrl: string | null };

// Étape 1 : nom, type, image et description. L'image part après l'enregistrement du
// brouillon, car elle est rangée dans le dossier du produit.
export function IdentityForm({ storeId, draft }: { storeId: string; draft?: Draft }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [productId, setProductId] = useState<string | null>(draft?.id ?? null);
  const [state, setState] = useState<ProductFormState>({});
  const [cover, setCover] = useState<{ file: File; preview: string } | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [pending, start] = useTransition();
  const errors = state.fieldErrors ?? {};
  const shown = cover?.preview ?? draft?.coverUrl;

  useEffect(() => () => void (cover && URL.revokeObjectURL(cover.preview)), [cover]);

  function choose(file: File | undefined) {
    if (!file) return;
    const problem = checkFile(file, "cover");
    setState({ error: problem ?? undefined });
    if (!problem) setCover({ file, preview: URL.createObjectURL(file) });
    if (input.current) input.current.value = "";
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    start(async () => {
      const saved = await saveProductIdentity(storeId, productId, formData);
      if (!saved.productId) return setState(saved);
      setProductId(saved.productId);
      setState({});
      if (cover) {
        try {
          const blob = await uploadFile(cover.file, { storeId, productId: saved.productId, kind: "cover" }, setProgress);
          const result = await setProductCover(storeId, saved.productId, blob.url);
          if (result.error) throw new Error(result.error);
        } catch (e) {
          setProgress(null);
          const reason = e instanceof Error ? e.message : "L'envoi a échoué.";
          return setState({ error: `Image non envoyée : ${reason} Votre brouillon est enregistré ; retirez l'image pour continuer sans elle.` });
        }
      }
      router.push(`/dashboard/${storeId}/products/${saved.productId}/assistant?step=2`);
    });
  }

  return (
    <form onSubmit={submit} className="card space-y-6 p-6" noValidate>
      <FormError message={state.error} />
      <Field label="Nom du produit" name="name" required maxLength={120} placeholder="Ex : Guide complet du e-commerce au Tchad" defaultValue={draft?.name} error={errors.name} autoFocus />
      <div>
        <p className="label mb-2">Type de produit</p>
        <TypeField defaultValue={draft?.type} />
      </div>
      <div>
        <p className="label mb-2">
          Image de couverture <span className="font-normal text-slate-500">(conseillée)</span>
        </p>
        <input ref={input} type="file" accept={UPLOAD_RULES.cover.accept} className="hidden" onChange={(e) => choose(e.target.files?.[0])} data-testid="cover" />
        <div className="flex flex-wrap items-center gap-4">
          <button
            type="button"
            onClick={() => input.current?.click()}
            className="relative grid h-32 w-44 shrink-0 place-items-center overflow-hidden rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50 text-slate-500 hover:border-brand hover:text-brand"
            aria-label={shown ? "Changer l'image" : "Ajouter une image"}
          >
            {shown ? (
              // eslint-disable-next-line @next/next/no-img-element -- aperçu local, pas encore en ligne
              <img src={shown} alt="" className="absolute inset-0 h-full w-full object-cover" />
            ) : (
              <ImagePlus size={26} />
            )}
          </button>
          <div className="text-xs text-slate-500">
            <p>JPG, PNG ou WebP · 5 Mo max</p>
            <p>Format 4:3 conseillé (1200 × 900)</p>
            {cover && (
              <button type="button" onClick={() => setCover(null)} className="mt-2 inline-flex items-center gap-1 font-bold text-flame">
                <X size={14} /> Retirer l&apos;image
              </button>
            )}
          </div>
        </div>
      </div>
      <label className="label">
        Description
        <textarea
          name="description"
          rows={7}
          maxLength={10000}
          defaultValue={draft?.description}
          className="field resize-y leading-relaxed"
          placeholder={"Ce que contient votre produit, à qui il s'adresse et ce que le client va obtenir."}
        />
        {errors.description && <span className="mt-1.5 block text-xs font-medium text-flame">{errors.description}</span>}
      </label>
      <div className="flex justify-end border-t border-slate-100 pt-5">
        <button type="submit" disabled={pending} className="btn-primary px-6 py-3">
          {pending && <Loader2 size={18} className="animate-spin" />}
          {progress !== null ? `Envoi de l'image… ${Math.round(progress)} %` : "Continuer"} <ArrowRight size={18} />
        </button>
      </div>
    </form>
  );
}
