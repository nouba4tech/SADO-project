import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { ArrowLeft, ChevronLeft, ChevronRight, Search } from "lucide-react";
import type { ReactNode } from "react";

// Éléments communs aux listes du tableau de bord.

export function PageHeader({ title, description, back, children }: { title: string; description?: string; back?: { href: string; label: string }; children?: ReactNode }) {
  return (
    <div>
      {back && (
        <Link href={back.href} className="mb-3 inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 hover:text-ink">
          <ArrowLeft size={16} /> {back.label}
        </Link>
      )}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{title}</h1>
          {description && <p className="mt-1 text-sm text-slate-500">{description}</p>}
        </div>
        {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
      </div>
    </div>
  );
}

export function EmptyState({ icon: Icon, title, text }: { icon: LucideIcon; title: string; text?: string }) {
  return (
    <div className="card mt-6 flex flex-col items-center px-6 py-16 text-center">
      <span className="grid h-14 w-14 place-items-center rounded-2xl bg-brand-50 text-brand">
        <Icon size={26} />
      </span>
      <p className="mt-5 text-lg font-bold">{title}</p>
      {text && <p className="mt-1 max-w-md text-sm text-slate-500">{text}</p>}
    </div>
  );
}

export function FilterTabs({ tabs, active }: { tabs: { key: string; label: string; href: string; count?: number }[]; active: string }) {
  return (
    <nav className="flex max-w-full gap-1 overflow-x-auto rounded-xl bg-slate-100 p-1">
      {tabs.map((t) => (
        <Link
          key={t.key}
          href={t.href}
          className={`shrink-0 rounded-lg px-3 py-1.5 text-sm font-semibold transition ${t.key === active ? "bg-white text-ink shadow-sm" : "text-slate-500 hover:text-ink"}`}
        >
          {t.label} {t.count !== undefined && <span className="text-slate-400">{t.count}</span>}
        </Link>
      ))}
    </nav>
  );
}

export function SearchBox({ q, placeholder }: { q: string; placeholder: string }) {
  return (
    <form className="relative w-full sm:w-72">
      <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
      <input name="q" defaultValue={q} placeholder={placeholder} aria-label={placeholder} className="field !mt-0 pl-9" />
    </form>
  );
}

export const PAGE_SIZE = 25;

export function pageNumber(value: unknown) {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 && n < 100_000 ? n : 1;
}

export function searchText(value: unknown) {
  return typeof value === "string" ? value.trim().slice(0, 80) : "";
}

export function Pagination({ base, params = {}, page, total }: { base: string; params?: Record<string, string>; page: number; total: number }) {
  const pages = Math.ceil(total / PAGE_SIZE);
  if (pages <= 1) return null;
  const href = (n: number) => `${base}?${new URLSearchParams({ ...params, page: String(n) })}`;
  return (
    <nav className="mt-4 flex items-center justify-between text-sm text-slate-500" aria-label="Pagination">
      <span>
        Page {page} sur {pages}
      </span>
      <span className="flex gap-2">
        {page > 1 && (
          <Link href={href(page - 1)} className="btn-outline px-3 py-2">
            <ChevronLeft size={16} /> Précédent
          </Link>
        )}
        {page < pages && (
          <Link href={href(page + 1)} className="btn-outline px-3 py-2">
            Suivant <ChevronRight size={16} />
          </Link>
        )}
      </span>
    </nav>
  );
}

export function Badge({ tone, children }: { tone: "green" | "amber" | "red" | "gray" | "blue"; children: ReactNode }) {
  const tones = {
    green: "bg-emerald-50 text-emerald-700",
    amber: "bg-sun-50 text-amber-700",
    red: "bg-flame-50 text-flame",
    gray: "bg-slate-100 text-slate-600",
    blue: "bg-brand-50 text-brand",
  };
  return <span className={`inline-block shrink-0 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold ${tones[tone]}`}>{children}</span>;
}

// L'argent fictif doit toujours se voir.
export function TestBadge({ test }: { test: boolean }) {
  return test ? <Badge tone="amber">Test</Badge> : null;
}
