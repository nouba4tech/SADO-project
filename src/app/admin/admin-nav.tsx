"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { BadgeCheck, LayoutDashboard, Menu, Settings, Store, Wallet, X, type LucideIcon } from "lucide-react";

type Counts = { kyc: number; withdrawals: number };

const items: { href: string; label: string; icon: LucideIcon; count?: keyof Counts }[] = [
  { href: "/admin", label: "Tableau de bord", icon: LayoutDashboard },
  { href: "/admin/stores", label: "Boutiques", icon: Store },
  { href: "/admin/withdrawals", label: "Retraits", icon: Wallet, count: "withdrawals" },
  { href: "/admin/kyc", label: "Identités", icon: BadgeCheck, count: "kyc" },
  { href: "/admin/settings", label: "Réglages", icon: Settings },
];

// Menu de l'administration : fixe à gauche sur grand écran, tiroir sur téléphone.
export function AdminNav({ counts }: { counts: Counts }) {
  const pathname = usePathname();
  const [openedOn, setOpenedOn] = useState<string | null>(null);
  const open = openedOn === pathname;

  const nav = (
    <nav className="space-y-1.5 px-4">
      {items.map(({ href, label, icon: Icon, count }) => {
        const active = href === "/admin" ? pathname === href : pathname.startsWith(href);
        const n = count ? counts[count] : 0;
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`flex h-11 items-center gap-3 rounded-xl px-3.5 text-[15px] font-semibold transition ${active ? "bg-white text-brand shadow-sm" : "text-white/85 hover:bg-white/10 hover:text-white"}`}
          >
            <Icon size={20} strokeWidth={active ? 2.3 : 1.8} className="shrink-0" />
            <span className="flex-1">{label}</span>
            {n > 0 && (
              <span className={`min-w-6 rounded-full px-1.5 py-0.5 text-center text-xs font-bold tabular-nums ${active ? "bg-brand text-white" : "bg-sun text-ink"}`} aria-label={`${n} en attente`}>
                {n}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );

  const brand = (
    <div className="flex h-20 items-center gap-2.5 px-6">
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-white">
        <Image src="/brand/sado-icon.png" alt="" width={26} height={26} priority />
      </span>
      <span className="text-xl font-extrabold tracking-tight text-white">SaDo</span>
      <span className="rounded-md bg-white/15 px-1.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-white/90">Admin</span>
    </div>
  );

  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col bg-brand lg:flex">
        {brand}
        {nav}
      </aside>
      <button type="button" onClick={() => setOpenedOn(pathname)} className="grid h-10 w-10 place-items-center rounded-xl border border-slate-200 lg:hidden" aria-label="Ouvrir le menu">
        <Menu size={20} />
      </button>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button type="button" className="absolute inset-0 bg-ink/40" aria-label="Fermer le menu" onClick={() => setOpenedOn(null)} />
          <aside className="absolute inset-y-0 left-0 flex w-72 flex-col bg-brand">
            <div className="flex items-center justify-between pr-4">
              {brand}
              <button type="button" onClick={() => setOpenedOn(null)} className="grid h-10 w-10 place-items-center rounded-xl text-white hover:bg-white/10" aria-label="Fermer le menu">
                <X size={20} />
              </button>
            </div>
            {nav}
          </aside>
        </div>
      )}
    </>
  );
}
