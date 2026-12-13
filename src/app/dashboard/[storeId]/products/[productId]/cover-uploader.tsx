"use client";

import Image from "next/image";
import { useRef, useState, useTransition } from "react";
import { ImagePlus, Loader2, Trash2, Upload } from "lucide-react";
import { UPLOAD_RULES } from "@/lib/uploads";
import { setProductCover } from "../actions";
import { checkFile, uploadFile } from "./upload";

export function CoverUploader({ storeId, productId, coverUrl }: { storeId: string; productId: string; coverUrl: string | null }) {
  const input = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [saving, startSaving] = useTransition();
  const busy = progress !== null || saving;

  async function send(file: File | undefined) {
    if (!file || busy) return;
    const problem = checkFile(file, "cover");
    if (problem) return setError(problem);
    setError(null);
    setProgress(0);
    try {
      const blob = await uploadFile(file, { storeId, productId, kind: "cover" }, setProgress);
      startSaving(async () => {
        const result = await setProductCover(storeId, productId, blob.url);
        if (result.error) setError(result.error);
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "L'envoi a échoué.");
    } finally {
      setProgress(null);
      if (input.current) input.current.value = "";
    }
  }

  function remove() {
    startSaving(async () => {
      const result = await setProductCover(storeId, productId, null);
      if (result.error) setError(result.error);
    });
  }

  return (
    <div>
      <input ref={input} type="file" accept={UPLOAD_RULES.cover.accept} className="hidden" onChange={(e) => send(e.target.files?.[0])} />

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          send(e.dataTransfer.files[0]);
        }}
        className={`relative grid aspect-[4/3] w-full max-w-xl place-items-center overflow-hidden rounded-2xl border-2 border-dashed transition ${
          dragging ? "border-brand bg-brand-50" : "border-slate-200 bg-slate-50"
        }`}
      >
        {coverUrl ? (
          <Image src={coverUrl} alt="Image de couverture" fill sizes="576px" className="object-cover" />
        ) : (
          <button type="button" onClick={() => input.current?.click()} disabled={busy} className="flex flex-col items-center p-6 text-center">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white text-brand shadow-sm">
              <ImagePlus size={22} />
            </span>
            <span className="mt-3 text-sm font-bold">Ajouter une image de couverture</span>
            <span className="mt-1 text-xs text-slate-500">Glissez-déposez ou cliquez · JPG, PNG, WebP · 5 Mo max · format 4:3 conseillé (1200 × 900)</span>
          </button>
        )}

        {busy && (
          <div className="absolute inset-0 grid place-items-center bg-white/80 backdrop-blur-sm">
            <div className="flex flex-col items-center gap-3">
              <Loader2 size={26} className="animate-spin text-brand" />
              <span className="text-sm font-semibold">{progress !== null ? `Envoi… ${Math.round(progress)} %` : "Enregistrement…"}</span>
            </div>
          </div>
        )}
      </div>

      {coverUrl && (
        <div className="mt-4 flex flex-wrap gap-3">
          <button type="button" onClick={() => input.current?.click()} disabled={busy} className="btn-outline">
            <Upload size={16} /> Changer l&apos;image
          </button>
          <button type="button" onClick={remove} disabled={busy} className="btn-outline text-flame hover:text-flame">
            <Trash2 size={16} /> Retirer
          </button>
        </div>
      )}

      {error && <p className="mt-3 text-sm font-medium text-flame">{error}</p>}
    </div>
  );
}
