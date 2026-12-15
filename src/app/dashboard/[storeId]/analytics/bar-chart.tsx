"use client";

import { useState } from "react";

export type Point = { label: string; full: string; value: number; text: string };

// Histogramme à une seule série : valeur au survol ou au clavier, tableau en complément.
export function BarChart({ title, total, points, axisMax, axisMid }: { title: string; total: string; points: Point[]; axisMax: string; axisMid: string }) {
  const [active, setActive] = useState<number | null>(null);
  const max = Math.max(1, ...points.map((p) => p.value));
  const step = Math.ceil(points.length / 4);
  const current = active === null ? null : points[active];

  return (
    <section className="card p-6">
      <h2 className="text-sm font-semibold text-slate-600">{title}</h2>
      <p className="mt-1 text-2xl font-extrabold tracking-tight">{total}</p>
      <p className="mt-1 h-5 text-sm text-slate-500" aria-live="polite">
        {current && (
          <>
            {current.full} : <strong className="text-ink">{current.text}</strong>
          </>
        )}
      </p>
      <div className="mt-3 flex gap-3">
        <div className="relative h-44 flex-1 border-b border-slate-300" onMouseLeave={() => setActive(null)}>
          <span className="absolute inset-x-0 top-0 border-t border-slate-100" />
          <span className="absolute inset-x-0 top-1/2 border-t border-slate-100" />
          <div className="absolute inset-0 flex items-stretch">
            {points.map((p, i) => (
              <button
                key={p.full}
                type="button"
                onMouseEnter={() => setActive(i)}
                onFocus={() => setActive(i)}
                onBlur={() => setActive(null)}
                onClick={() => setActive(i)}
                className="flex min-w-0 flex-1 items-end justify-center px-px outline-none"
                aria-label={`${p.full} : ${p.text}`}
              >
                <span
                  className={`w-full max-w-6 rounded-t transition-colors ${active === i ? "bg-brand-800" : "bg-brand"}`}
                  style={{ height: p.value ? `${Math.max(2, (p.value / max) * 100)}%` : 0 }}
                />
              </button>
            ))}
          </div>
        </div>
        <div className="relative h-44 w-14 shrink-0 text-xs text-slate-500">
          <span className="absolute top-0 -translate-y-1/2">{axisMax}</span>
          <span className="absolute top-1/2 -translate-y-1/2">{axisMid}</span>
          <span className="absolute bottom-0 translate-y-1/2">0</span>
        </div>
      </div>
      <div className="mt-2 flex gap-3 text-xs text-slate-500">
        <div className="relative h-4 flex-1">
          {points.map((p, i) =>
            i % step === 0 ? (
              <span key={p.full} className={`absolute whitespace-nowrap ${i === 0 ? "" : "-translate-x-1/2"}`} style={{ left: i === 0 ? 0 : `${((i + 0.5) / points.length) * 100}%` }}>
                {p.label}
              </span>
            ) : null,
          )}
        </div>
        <span className="w-14 shrink-0" />
      </div>
      <details className="mt-4 text-sm">
        <summary className="cursor-pointer text-xs font-semibold text-slate-500">Voir le tableau</summary>
        <table className="mt-2 w-full text-left text-sm">
          <tbody>
            {points.filter((p) => p.value > 0).map((p) => (
              <tr key={p.full} className="border-t border-slate-100">
                <th scope="row" className="py-1.5 font-normal text-slate-600">{p.full}</th>
                <td className="py-1.5 text-right font-semibold tabular-nums">{p.text}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  );
}
