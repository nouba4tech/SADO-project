"use client";

import { useRef, useState, useTransition } from "react";
import { FileText, FileUp, Loader2, Trash2 } from "lucide-react";
import { UPLOAD_RULES, formatBytes } from "@/lib/uploads";
import { addProductFile, deleteProductFile } from "../actions";
import { checkFile, uploadFile } from "./upload";

type ProductFile = { id: string; name: string; size: number; mimeType: string };

export function FilesManager({ storeId, productId, files }: { storeId: string; productId: string; files: ProductFile[] }) {
  const input = useRef<HTMLInputElement>(null);
  const [current, setCurrent] = useState<{ name: string; progress: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  async function send(list: FileList | null) {
    if (!list || list.length === 0 || current) return;
    setError(null);
    for (const file of Array.from(list)) {
      const problem = checkFile(file, "file");
      if (problem) {
        setError(problem);
        continue;
      }
      setCurrent({ name: file.name, progress: 0 });
      try {
        const blob = await uploadFile(file, { storeId, productId, kind: "file" }, (progress) => setCurrent({ name: file.name, progress }));
        const result = await addProductFile(storeId, productId, {
          url: blob.url,
          name: file.name,
          size: file.size,
          mimeType: file.type,
        });
        if (result.error) setError(result.error);
      } catch (e) {
        setError(e instanceof Error ? e.message : "L'envoi a échoué.");
      }
    }
    setCurrent(null);
    if (input.current) input.current.value = "";
  }

  function remove(file: ProductFile) {
    if (!confirm(`Supprimer « ${file.name} » ? Les prochains acheteurs ne le recevront plus.`)) return;
    setDeleting(file.id);
    startTransition(async () => {
      const result = await deleteProductFile(storeId, productId, file.id);
      if (result.error) setError(result.error);
      setDeleting(null);
    });
  }

  return (
    <div>
      <input ref={input} type="file" multiple className="hidden" onChange={(e) => send(e.target.files)} />

      {files.length > 0 && (
        <ul className="mb-4 divide-y divide-slate-100 rounded-2xl border border-slate-200">
          {files.map((file) => (
            <li key={file.id} className="flex items-center gap-3 px-4 py-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand">
                <FileText size={18} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{file.name}</span>
                <span className="block text-xs text-slate-500">{formatBytes(file.size)}</span>
              </span>
              <button
                type="button"
                onClick={() => remove(file)}
                disabled={deleting === file.id}
                className="grid h-9 w-9 place-items-center rounded-lg text-slate-400 transition hover:bg-flame-50 hover:text-flame"
                aria-label={`Supprimer ${file.name}`}
              >
                {deleting === file.id ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />}
              </button>
            </li>
          ))}
        </ul>
      )}

      <button
        type="button"
        onClick={() => input.current?.click()}
        disabled={Boolean(current)}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          send(e.dataTransfer.files);
        }}
        className={`flex w-full flex-col items-center rounded-2xl border-2 border-dashed px-6 py-10 text-center transition ${
          dragging ? "border-brand bg-brand-50" : "border-slate-200 bg-slate-50 hover:border-slate-300"
        }`}
      >
        {current ? (
          <>
            <Loader2 size={24} className="animate-spin text-brand" />
            <span className="mt-3 max-w-full truncate text-sm font-bold">{current.name}</span>
            <span className="mt-2 h-2 w-full max-w-xs overflow-hidden rounded-full bg-slate-200">
              <span className="block h-full rounded-full bg-brand transition-all" style={{ width: `${current.progress}%` }} />
            </span>
            <span className="mt-1 text-xs text-slate-500">{Math.round(current.progress)} %</span>
          </>
        ) : (
          <>
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white text-brand shadow-sm">
              <FileUp size={22} />
            </span>
            <span className="mt-3 text-sm font-bold">Ajouter des fichiers</span>
            <span className="mt-1 text-xs text-slate-500">
              PDF, ZIP, vidéo, audio… · {formatBytes(UPLOAD_RULES.file.maxBytes)} max par fichier · 20 fichiers max
            </span>
          </>
        )}
      </button>

      {error && <p className="mt-3 text-sm font-medium text-flame">{error}</p>}
    </div>
  );
}
