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
  PanelLeftClose,
  PanelLeftOpen,
  ReceiptText,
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
  { href: "/automations", label: "Automatisation", icon: Zap },
  { href: "/analytics", label: "Analytiques", icon: TrendingUp },
  { href: "/more", label: "Autres", icon: LayoutGrid },
];

export function Sidebar({ storeId, isOwner, initialMini }: { storeId: string; isOwner: boolean; initialMini: boolean }) {
  const pathname = usePathname();
  // Le menu mobile reste ouvert tant qu'on est sur la page où il a été ouvert :
  // il se ferme donc de lui-même après une navigation.
  const [openedOn, setOpenedOn] = useState<string | null>(null);
  const open = openedOn === pathname;
  const setOpen = (value: boolean) => setOpenedOn(value ? pathname : null);
  const base = `/dashboard/${storeId}`;
  const [mini, setMini] = useState(initialMini);
  const toggleMini = () => {
    const value = mini ? "full" : "mini";
    setMini(!mini);
    document.getElementById("shell")?.setAttribute("data-menu", value);
    document.cookie = `sado_menu=${value}; path=/dashboard; max-age=31536000; samesite=lax`;
  };

  const nav = (compact: boolean) => (
    <nav className={`space-y-2 ${compact ? "px-4" : "px-5"}`}>
      {items.filter((item) => isOwner || !item.ownerOnly).map(({ href, label, icon: Icon }) => {
        const target = base + href;
        const active = href === "" ? pathname === base : pathname.startsWith(target) || (href === "/more" && pathname === `${base}/settings`);
        return (
          <Link
            key={label}
            href={target}
            aria-current={active ? "page" : undefined}
            aria-label={compact ? label : undefined}
            title={compact ? label : undefined}
            className={`flex h-12 items-center gap-3.5 rounded-xl text-[15px] font-semibold transition ${compact ? "justify-center" : "px-4"} ${
              active ? "bg-white text-brand shadow-sm" : "text-white/85 hover:bg-white/10 hover:text-white"
            }`}
          >
            <Icon size={21} strokeWidth={active ? 2.3 : 1.8} className="shrink-0" />
            {!compact && label}
          </Link>
        );
      })}
    </nav>
  );

  const brand = (
    <div className="flex h-20 items-center gap-2.5">
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-white">
        <Image src="/brand/sado-icon.png" alt="" width={26} height={26} />
      </span>
      <span className="text-xl font-extrabold tracking-tight text-white">SaDo</span>
    </div>
  );

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-slate-200 text-slate-600 lg:hidden"
        aria-label="Ouvrir le menu"
      >
        <Menu size={20} />
      </button>

      {/* Bureau */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col bg-brand transition-[width] group-data-[menu=mini]/shell:w-20 lg:flex">
        <div className={`flex items-center ${mini ? "h-20 justify-center" : "justify-between pl-6 pr-4"}`}>
          {!mini && brand}
          <button
            type="button"
            onClick={toggleMini}
            aria-expanded={!mini}
            aria-label={mini ? "Agrandir le menu" : "Réduire le menu"}
            className="grid h-10 w-10 place-items-center rounded-xl text-white/85 hover:bg-white/10 hover:text-white"
          >
            {mini ? <PanelLeftOpen size={21} /> : <PanelLeftClose size={21} />}
          </button>
        </div>
        <div className="mt-4 flex-1 overflow-y-auto pb-6">{nav(mini)}</div>
      </aside>

      {/* Mobile */}
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button className="absolute inset-0 bg-ink/40" onClick={() => setOpen(false)} aria-label="Fermer le menu" />
          <aside className="absolute inset-y-0 left-0 flex w-72 flex-col bg-brand">
            <div className="flex items-center justify-between pl-6 pr-4">
              {brand}
              <button onClick={() => setOpen(false)} className="text-white/80" aria-label="Fermer le menu">
                <X size={22} />
              </button>
            </div>
            <div className="mt-2 flex-1 overflow-y-auto pb-6">{nav(false)}</div>
          </aside>
        </div>
      )}
    </>
  );
}
