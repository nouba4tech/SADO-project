"use client";

import { useState, type KeyboardEvent, type PointerEvent } from "react";
import type { TrendPoint } from "@/lib/admin-stats";

type Metric = "volume" | "revenue" | "sales" | "users";

const fcfa = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 });
const compact = new Intl.NumberFormat("fr-FR", { notation: "compact", maximumFractionDigits: 1 });

const METRICS: Record<Metric, { label: string; money: boolean; unit: [string, string] }> = {
  volume: { label: "Volume des ventes", money: true, unit: ["", ""] },
  revenue: { label: "Revenus SaDo", money: true, unit: ["", ""] },
  sales: { label: "Ventes", money: false, unit: ["vente", "ventes"] },
  users: { label: "Inscriptions", money: false, unit: ["inscription", "inscriptions"] },
};

const show = (m: Metric, v: number) => (METRICS[m].money ? `${fcfa.format(v)} FCFA` : `${fcfa.format(v)} ${METRICS[m].unit[v > 1 ? 1 : 0]}`);

// Graduations rondes : 0, 5 000, 10 000…
function ticks(max: number) {
  const raw = Math.max(1, max / 4);
  const unit = 10 ** Math.floor(Math.log10(raw));
  const step = Math.max(1, [1, 2, 5, 10].map((n) => n * unit).find((n) => n >= raw)!);
  return Array.from({ length: Math.max(4, Math.ceil(max / step)) + 1 }, (_, i) => i * step);
}

// Courbe lissée qui ne dépasse jamais les points (interpolation monotone).
function smooth(p: { x: number; y: number }[]) {
  if (p.length < 2) return "";
  const slope = p.slice(1).map((b, i) => (b.y - p[i].y) / (b.x - p[i].x));
  const tangent = p.map((_, i) => {
    if (i === 0) return slope[0];
    if (i === p.length - 1) return slope[i - 1];
    const [a, b] = [slope[i - 1], slope[i]];
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  });
  return p
    .map((b, i) => {
      if (i === 0) return `M${b.x},${b.y}`;
      const a = p[i - 1];
      const d = (b.x - a.x) / 3;
      return `C${a.x + d},${a.y + tangent[i - 1] * d} ${b.x - d},${b.y - tangent[i] * d} ${b.x},${b.y}`;
    })
    .join(" ");
}

export function TrendChart({ points, totals }: { points: TrendPoint[]; totals: Record<Metric, number> }) {
  const [metric, setMetric] = useState<Metric>("volume");
  const [active, setActive] = useState<number | null>(null);
  const last = points.length - 1;
  const values = points.map((p) => p[metric]);
  const scale = ticks(Math.max(...values));
  const top = scale[scale.length - 1];
  const at = values.map((v, i) => ({ x: last ? (i / last) * 100 : 50, y: 100 - (v / top) * 100 }));
  const line = smooth(at);
  const current = active === null ? null : points[active];
  // Assez d'étiquettes pour se repérer, sans chevauchement.
  const every = Math.ceil(points.length / 7);

  const move = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    setActive(Math.min(last, Math.max(0, Math.round(((e.clientX - box.left) / box.width) * last))));
  };
  const keys = (e: KeyboardEvent) => {
    const from = active ?? last;
    const next = { ArrowLeft: from - 1, ArrowRight: from + 1, Home: 0, End: last }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    setActive(Math.min(last, Math.max(0, next)));
  };

  return (
    <section className="card p-5 sm:p-6">
      <div role="tablist" aria-label="Indicateur affiché" className="-mx-1 flex gap-1 overflow-x-auto">
        {(Object.keys(METRICS) as Metric[]).map((m) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={m === metric}
            onClick={() => setMetric(m)}
            className={`min-w-[9.5rem] shrink-0 rounded-xl px-3 py-2.5 text-left transition ${m === metric ? "bg-brand-50 ring-1 ring-brand-200" : "hover:bg-slate-50"}`}
          >
            <span className={`block text-xs font-semibold ${m === metric ? "text-brand-700" : "text-slate-500"}`}>{METRICS[m].label}</span>
            <span className="mt-0.5 block text-lg font-extrabold tracking-tight tabular-nums">{show(m, totals[m])}</span>
          </button>
        ))}
      </div>

      <div className="mt-6 flex h-64 gap-3 sm:h-80">
        <div className="relative w-12 shrink-0 text-right text-xs tabular-nums text-slate-500" aria-hidden>
          {scale.map((n) => (
            <span key={n} className="absolute right-0 translate-y-1/2" style={{ bottom: `${(n / top) * 100}%` }}>
              {compact.format(n)}
            </span>
          ))}
        </div>
        <div
          className="relative mr-2 flex-1 touch-pan-y rounded outline-none focus-visible:ring-4 focus-visible:ring-brand-100"
          tabIndex={0}
          role="group"
          aria-label={`${METRICS[metric].label} par période. Utilisez les flèches pour parcourir.`}
          onPointerMove={move}
          onPointerDown={move}
          onPointerLeave={() => setActive(null)}
          onFocus={() => setActive((i) => i ?? last)}
          onBlur={() => setActive(null)}
          onKeyDown={keys}
        >
          {scale.map((n) => (
            <span key={n} className={`absolute inset-x-0 border-t ${n === 0 ? "border-slate-300" : "border-slate-100"}`} style={{ bottom: `${(n / top) * 100}%` }} />
          ))}
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden>
            <defs>
              <linearGradient id="trend-fill" x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor="var(--color-brand)" stopOpacity={0.22} />
                <stop offset="100%" stopColor="var(--color-brand)" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <path d={`${line} L100,100 L0,100 Z`} fill="url(#trend-fill)" />
            <path d={line} fill="none" className="stroke-brand" strokeWidth={2} vectorEffect="non-scaling-stroke" />
          </svg>
          {active !== null && (
            <>
              <span className="absolute inset-y-0 border-l border-slate-300" style={{ left: `${at[active].x}%` }} />
              <span
                className="absolute h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-brand shadow"
                style={{ left: `${at[active].x}%`, top: `${at[active].y}%` }}
              />
            </>
          )}
          {current && active !== null && (
            <div
              className={`pointer-events-none absolute top-0 z-10 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm shadow-lg ${active > last / 2 ? "-ml-3 -translate-x-full" : "ml-3"}`}
              style={{ left: `${at[active].x}%` }}
              aria-live="polite"
            >
              <span className="block text-xs text-slate-500 first-letter:uppercase">{current.full}</span>
              <strong className="block tabular-nums">{show(metric, current[metric])}</strong>
              {metric !== "sales" && metric !== "users" && <span className="block text-xs text-slate-500">{show("sales", current.sales)}</span>}
            </div>
          )}
        </div>
      </div>
      <div className="relative ml-[3.75rem] mr-2 mt-3 h-5 text-xs text-slate-500" aria-hidden>
        {points.map((p, i) =>
          (last - i) % every === 0 ? (
            <span key={p.key} className="absolute -translate-x-1/2 whitespace-nowrap" style={{ left: `${at[i].x}%` }}>
              {p.label}
            </span>
          ) : null,
        )}
      </div>
      <details className="mt-4 text-sm">
        <summary className="w-fit cursor-pointer text-xs font-semibold text-slate-500">Voir le tableau</summary>
        <div className="mt-2 max-h-72 overflow-auto">
          <table className="w-full text-left">
            <thead className="text-xs text-slate-500">
              <tr>
                <th className="py-1.5 font-semibold">Période</th>
                <th className="py-1.5 text-right font-semibold">Ventes</th>
                <th className="py-1.5 text-right font-semibold">Volume</th>
                <th className="py-1.5 text-right font-semibold">Revenus SaDo</th>
                <th className="py-1.5 text-right font-semibold">Inscriptions</th>
              </tr>
            </thead>
            <tbody>
              {points.map((p) => (
                <tr key={p.key} className="border-t border-slate-100 tabular-nums">
                  <th scope="row" className="py-1.5 font-normal text-slate-600 first-letter:uppercase">{p.full}</th>
                  <td className="py-1.5 text-right">{p.sales}</td>
                  <td className="py-1.5 text-right">{fcfa.format(p.volume)}</td>
                  <td className="py-1.5 text-right">{fcfa.format(p.revenue)}</td>
                  <td className="py-1.5 text-right">{p.users}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}
