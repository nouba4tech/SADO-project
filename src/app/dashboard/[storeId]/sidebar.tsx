"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  Boxes,
  LayoutGrid,
  LayoutDashboard,
  Menu,
  ReceiptText,
  Settings,
  ShoppingCart,
  TrendingUp,
  Wallet,
  X,
  Zap,
  type LucideIcon,
} from "lucide-react";

const items: { href: string; label: string; icon: LucideIcon; ownerOnly?: boolean }[] = [
  { href: "", label: "Tableau de bord", icon: LayoutDashboard },
  { href: "/products", label: "Produits", icon: Boxes },
  { href: "/sales", label: "Ventes", icon: ReceiptText },
  { href: "/transactions", label: "Transactions", icon: Wallet, ownerOnly: true },
  { href: "/carts", label: "Paniers", icon: ShoppingCart },
  { href: "/analytics", label: "Analytiques", icon: TrendingUp },
  { href: "/automations", label: "Automatisation", icon: Zap },
  { href: "/more", label: "Autres", icon: LayoutGrid },
  { href: "/settings", label: "Paramètres", icon: Settings, ownerOnly: true },
];

export function Sidebar({ storeId, isOwner }: { storeId: string; isOwner: boolean }) {
  const pathname = usePathname();
  // Le menu mobile reste ouvert tant qu'on est sur la page où il a été ouvert :
  // il se ferme donc de lui-même après une navigation.
  const [openedOn, setOpenedOn] = useState<string | null>(null);
  const open = openedOn === pathname;
  const setOpen = (value: boolean) => setOpenedOn(value ? pathname : null);
  const base = `/dashboard/${storeId}`;

  const nav = (
    <nav className="space-y-1 px-3">
      {items.filter((item) => isOwner || !item.ownerOnly).map(({ href, label, icon: Icon }) => {
        const target = base + href;
        const active = href === "" ? pathname === base : pathname.startsWith(target);
        return (
          <Link
            key={label}
            href={target}
            className={`flex h-11 items-center gap-3 rounded-xl px-3.5 text-sm font-semibold transition ${
              active ? "bg-white text-brand shadow-sm" : "text-white/85 hover:bg-white/10 hover:text-white"
            }`}
          >
            <Icon size={19} strokeWidth={active ? 2.4 : 1.9} />
            {label}
          </Link>
        );
      })}
    </nav>
  );

  const brand = (
    <div className="flex h-[72px] items-center gap-2.5 px-6">
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-white">
        <Image src="/brand/sado-icon.png" alt="" width={26} height={26} />
      </span>
      <span className="text-xl font-extrabold tracking-tight text-white">Sado</span>
    </div>
  );

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="grid h-10 w-10 place-items-center rounded-xl border border-slate-200 text-slate-600 lg:hidden"
        aria-label="Ouvrir le menu"
      >
        <Menu size={20} />
      </button>

      {/* Bureau */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col bg-brand lg:flex">
        {brand}
        <div className="mt-2 flex-1 overflow-y-auto pb-6">{nav}</div>
        <div className="flex gap-1.5 px-6 pb-6">
          <span className="h-1.5 w-8 rounded-full bg-white/80" />
          <span className="h-1.5 w-4 rounded-full bg-sun" />
          <span className="h-1.5 w-4 rounded-full bg-flame" />
        </div>
      </aside>

      {/* Mobile */}
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button className="absolute inset-0 bg-ink/40" onClick={() => setOpen(false)} aria-label="Fermer le menu" />
          <aside className="absolute inset-y-0 left-0 flex w-72 flex-col bg-brand">
            <div className="flex items-center justify-between pr-4">
              {brand}
              <button onClick={() => setOpen(false)} className="text-white/80" aria-label="Fermer le menu">
                <X size={22} />
              </button>
            </div>
            <div className="mt-2 flex-1 overflow-y-auto pb-6">{nav}</div>
          </aside>
        </div>
      )}
    </>
  );
}
