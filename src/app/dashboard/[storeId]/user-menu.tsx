"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ChevronDown, LogOut, ShieldCheck, Store, UserRound } from "lucide-react";
import { logout } from "../../(auth)/actions";

export function UserMenu({ name, email, initials, isAdmin }: { name: string; email: string; initials: string; isAdmin: boolean }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  return (
    <div ref={ref} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-3 rounded-xl py-1.5 pl-1.5 pr-2 hover:bg-slate-50"
        aria-expanded={open}
        aria-label="Mon compte"
      >
        <span className="grid h-9 w-9 place-items-center rounded-full bg-brand-50 text-xs font-bold text-brand">{initials}</span>
        <span className="hidden text-left xl:block">
          <span className="block text-sm font-bold leading-tight">{name}</span>
          <span className="block text-xs text-slate-500">{email}</span>
        </span>
        <ChevronDown size={16} className="text-slate-400" />
      </button>
      {open && (
        <div className="absolute right-0 top-full z-40 mt-2 w-56 overflow-hidden rounded-xl border border-slate-200 bg-white py-1.5 shadow-lg">
          <Link href="/dashboard" className="flex items-center gap-2.5 px-4 py-2.5 text-sm font-medium hover:bg-slate-50">
            <Store size={16} /> Mes boutiques
          </Link>
          <Link href="/dashboard/account" className="flex items-center gap-2.5 px-4 py-2.5 text-sm font-medium hover:bg-slate-50">
            <UserRound size={16} /> Mon compte
          </Link>
          {isAdmin && (
            <Link href="/admin" className="flex items-center gap-2.5 px-4 py-2.5 text-sm font-medium hover:bg-slate-50">
              <ShieldCheck size={16} /> Administration
            </Link>
          )}
          <form action={logout}>
            <button className="flex w-full items-center gap-2.5 px-4 py-2.5 text-sm font-medium text-flame hover:bg-flame-50">
              <LogOut size={16} /> Se déconnecter
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
