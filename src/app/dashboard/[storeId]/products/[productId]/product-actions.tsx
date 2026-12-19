"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Copy, Eye, EyeOff, Loader2, MoreHorizontal, Rocket, Trash2 } from "lucide-react";
import { ShareButton } from "@/components/share";
import { deleteProduct, duplicateProduct, setProductStatus } from "../actions";

type Props = { storeId: string; productId: string; published: boolean; previewHref: string; name: string; link: string };

export function ProductActions({ storeId, productId, published, previewHref, name, link }: Props) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const menu = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const close = (e: MouseEvent) => {
      if (!menu.current?.contains(e.target as Node)) setMenuOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [menuOpen]);

  function run(task: () => Promise<{ error?: string } | void>) {
    setError(null);
    setMenuOpen(false);
    startTransition(async () => {
      const result = await task();
      if (result && result.error) setError(result.error);
    });
  }

  return (
    <div className="flex flex-col items-end gap-2">
      <div className="flex flex-wrap items-center gap-2">
        {published && <ShareButton url={link} title={name} text={name} className="btn-primary" />}
        <a href={previewHref} target="_blank" rel="noopener noreferrer" className="btn-outline">
          <Eye size={16} /> Aperçu
        </a>
        <button
          type="button"
          disabled={pending}
          onClick={() => {
            if (!published && !confirm("Publier ce produit ? Vous confirmez en être l'auteur ou avoir le droit de le vendre.")) return;
            run(() => setProductStatus(storeId, productId, !published));
          }}
          className={published ? "btn-outline" : "btn-primary"}
        >
          {pending ? <Loader2 size={16} className="animate-spin" /> : published ? <EyeOff size={16} /> : <Rocket size={16} />}
          {published ? "Dépublier" : "Publier"}
        </button>
        <div ref={menu} className="relative">
          <button type="button" onClick={() => setMenuOpen((o) => !o)} className="btn-outline px-2.5" aria-label="Plus d'actions" aria-expanded={menuOpen}>
            <MoreHorizontal size={18} />
          </button>
          {menuOpen && (
            <div className="absolute right-0 top-full z-20 mt-2 w-52 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-lg">
              <button
                type="button"
                onClick={() => run(() => duplicateProduct(storeId, productId))}
                className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-sm font-semibold hover:bg-slate-50"
              >
                <Copy size={16} /> Dupliquer
              </button>
              <button
                type="button"
                onClick={() => {
                  if (confirm("Supprimer définitivement ce produit, son image et ses fichiers ?")) run(() => deleteProduct(storeId, productId));
                }}
                className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-sm font-semibold text-flame hover:bg-flame-50"
              >
                <Trash2 size={16} /> Supprimer
              </button>
            </div>
          )}
        </div>
      </div>
      {error && <p className="max-w-md text-right text-sm font-medium text-flame">{error}</p>}
    </div>
  );
}
