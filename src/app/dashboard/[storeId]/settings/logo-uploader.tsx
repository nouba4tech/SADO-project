"use client";

import Image from "next/image";
import { useRef, useState, useTransition } from "react";
import { Loader2, Trash2, Upload } from "lucide-react";
import { initials } from "@/lib/format";
import { UPLOAD_RULES } from "@/lib/uploads";
import { setStoreLogo } from "../../actions";
import { checkFile, uploadFile } from "../products/[productId]/upload";

export function LogoUploader({ storeId, logoUrl, name, color }: { storeId: string; logoUrl: string | null; name: string; color: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();

  function save(file: File | null) {
    const problem = file && checkFile(file, "logo");
    if (problem) return setError(problem);
    setError(null);
    start(async () => {
      try {
        const url = file ? (await uploadFile(file, { storeId, kind: "logo" }, () => {})).url : null;
        const result = await setStoreLogo(storeId, url);
        if (result.error) setError(result.error);
      } catch (e) {
        setError(e instanceof Error ? e.message : "L'envoi a échoué.");
      } finally {
        if (input.current) input.current.value = "";
      }
    });
  }

  return (
    <section className="card mt-6 p-6">
      <h2 className="text-lg font-bold">Logo</h2>
      <p className="mt-1 text-sm text-slate-500">Image carrée conseillée · JPG, PNG ou WebP · 2 Mo max.</p>
      <div className="mt-5 flex flex-wrap items-center gap-4">
        <span className="relative grid h-16 w-16 place-items-center overflow-hidden rounded-2xl text-lg font-bold text-white" style={{ background: color }}>
          {logoUrl ? <Image src={logoUrl} alt="Logo de la boutique" fill sizes="64px" className="object-cover" /> : initials(name)}
        </span>
        <input ref={input} type="file" accept={UPLOAD_RULES.logo.accept} className="hidden" onChange={(e) => e.target.files?.[0] && save(e.target.files[0])} />
        <button type="button" disabled={busy} onClick={() => input.current?.click()} className="btn-outline">
          {busy ? <Loader2 size={16} className="animate-spin" /> : <Upload size={16} />} {logoUrl ? "Changer" : "Ajouter un logo"}
        </button>
        {logoUrl && (
          <button type="button" disabled={busy} onClick={() => save(null)} className="btn-outline text-flame hover:text-flame">
            <Trash2 size={16} /> Retirer
          </button>
        )}
      </div>
      {error && <p className="mt-3 text-sm font-medium text-flame">{error}</p>}
    </section>
  );
}
