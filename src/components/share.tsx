"use client";

import { Check, Copy, MessageCircle, Share2, X } from "lucide-react";
import { useEffect, useState } from "react";

// Partage d'un lien de vente. Chaque bouton marque l'origine (?src=...) : le vendeur
// voit ensuite dans ses analytiques d'où viennent ses visiteurs.

function copyText(text: string) {
  if (navigator.clipboard) return navigator.clipboard.writeText(text);
  // Anciens téléphones : copie par un champ invisible.
  const area = document.createElement("textarea");
  area.value = text;
  area.style.position = "fixed";
  area.style.opacity = "0";
  document.body.appendChild(area);
  area.select();
  const done = document.execCommand("copy");
  area.remove();
  return done ? Promise.resolve() : Promise.reject(new Error("copie impossible"));
}

export function SharePanel({ url, text }: { url: string; text: string }) {
  const [copied, setCopied] = useState(false);
  const tagged = (src: string) => `${url}?src=${src}`;
  const networks = [
    { label: "WhatsApp", href: `https://wa.me/?text=${encodeURIComponent(`${text}\n${tagged("whatsapp")}`)}` },
    { label: "Facebook", href: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(tagged("facebook"))}` },
    { label: "Telegram", href: `https://t.me/share/url?url=${encodeURIComponent(tagged("telegram"))}&text=${encodeURIComponent(text)}` },
  ];
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-1.5 pl-3.5">
        <span className="min-w-0 flex-1 truncate text-sm text-slate-600" data-testid="share-url">
          {url}
        </span>
        <button
          type="button"
          className="btn-primary shrink-0 px-3 py-2"
          onClick={() =>
            copyText(url).then(
              () => {
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
              },
              () => window.prompt("Copiez ce lien :", url),
            )
          }
        >
          {copied ? <Check size={16} /> : <Copy size={16} />} {copied ? "Copié" : "Copier"}
        </button>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {networks.map((n) => (
          <a key={n.label} href={n.href} target="_blank" rel="noopener noreferrer" className="btn-outline px-2">
            {n.label === "WhatsApp" && <MessageCircle size={16} className="text-emerald-600" />} {n.label}
          </a>
        ))}
      </div>
    </div>
  );
}

export function ShareButton({ url, title, text, label = "Partager", className = "btn-outline" }: { url: string; title: string; text: string; label?: string; className?: string }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const close = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", close);
    return () => document.removeEventListener("keydown", close);
  }, [open]);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={className} aria-label={label || `Partager ${title}`}>
        <Share2 size={16} /> {label}
      </button>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center p-4 sm:items-center" role="dialog" aria-modal="true" aria-label={`Partager ${title}`}>
          <button type="button" className="absolute inset-0 bg-ink/40" onClick={() => setOpen(false)} aria-label="Fermer" tabIndex={-1} />
          <div className="relative w-full max-w-md rounded-2xl bg-white p-6 text-left shadow-xl">
            <div className="mb-4 flex items-start justify-between gap-4">
              <div className="min-w-0">
                <h2 className="text-lg font-bold">Partager</h2>
                <p className="truncate text-sm text-slate-500">{title}</p>
              </div>
              <button type="button" onClick={() => setOpen(false)} className="text-slate-400 hover:text-ink" aria-label="Fermer la fenêtre">
                <X size={20} />
              </button>
            </div>
            <SharePanel url={url} text={text} />
          </div>
        </div>
      )}
    </>
  );
}
