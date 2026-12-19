"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Check, ChevronsUpDown, LayoutGrid, Plus } from "lucide-react";

// Sélecteur de boutique, en haut de l'écran.
export function StoreSwitcher({ stores, currentId }: { stores: { id: string; name: string; color: string }[]; currentId: string }) {
  const pathname = usePathname();
  // Se referme de lui-même après une navigation.
  const [openedOn, setOpenedOn] = useState<string | null>(null);
  const open = openedOn === pathname;
  const ref = useRef<HTMLDivElement>(null);
  const current = stores.find((s) => s.id === currentId);

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpenedOn(null);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  return (
    <div ref={ref} className="relative min-w-0">
      <button
        type="button"
        onClick={() => setOpenedOn(open ? null : pathname)}
        aria-expanded={open}
        aria-label="Changer de boutique"
        className="flex w-full min-w-0 items-center gap-2.5 rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold hover:bg-slate-50"
      >
        <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: current?.color }} />
        <span className="truncate">{current?.name}</span>
        <ChevronsUpDown size={15} className="shrink-0 text-slate-400" />
      </button>
      {open && (
        <div className="absolute left-0 top-full z-40 mt-2 w-64 overflow-hidden rounded-xl border border-slate-200 bg-white py-1.5 shadow-lg">
          <ul className="max-h-72 overflow-y-auto">
            {stores.map((s) => (
              <li key={s.id}>
                <Link href={`/dashboard/${s.id}`} className="flex items-center gap-2.5 px-4 py-2.5 text-sm font-medium hover:bg-slate-50">
                  <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: s.color }} />
                  <span className="min-w-0 flex-1 truncate">{s.name}</span>
                  {s.id === currentId && <Check size={16} className="text-brand" />}
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-1.5 border-t border-slate-100 pt-1.5">
            <Link href="/dashboard" className="flex items-center gap-2.5 px-4 py-2.5 text-sm font-medium hover:bg-slate-50">
              <LayoutGrid size={16} /> Toutes vos boutiques
            </Link>
            <Link href="/dashboard/new" className="flex items-center gap-2.5 px-4 py-2.5 text-sm font-medium text-brand hover:bg-brand-50">
              <Plus size={16} /> Nouvelle boutique
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
