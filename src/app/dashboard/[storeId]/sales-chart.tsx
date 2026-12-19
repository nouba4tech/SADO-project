"use client";

import { useState, type KeyboardEvent, type PointerEvent } from "react";

export type MonthPoint = { label: string; full: string; count: number; text: string };

// Graduations entières et rondes : 0, 1, 2… ou 0, 5, 10…
function ticks(max: number) {
  const raw = Math.max(1, max / 4);
  const unit = 10 ** Math.floor(Math.log10(raw));
  const step = Math.max(1, [1, 2, 5, 10].map((n) => n * unit).find((n) => n >= raw)!);
  const top = Math.max(4 * step, Math.ceil(max / step) * step);
  return Array.from({ length: top / step + 1 }, (_, i) => i * step);
}

// Courbe lissée qui passe par chaque point sans jamais descendre sous zéro (interpolation monotone).
function smooth(p: { x: number; y: number }[]) {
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

export function SalesChart({ points }: { points: MonthPoint[] }) {
  const [active, setActive] = useState<number | null>(null);
  const last = points.length - 1;
  const scale = ticks(Math.max(...points.map((p) => p.count)));
  const top = scale[scale.length - 1];
  const at = points.map((p, i) => ({ x: (i / last) * 100, y: 100 - (p.count / top) * 100 }));
  const line = smooth(at);
  const current = active === null ? null : points[active];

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
    <section className="card border-2 p-5 sm:p-7">
      <h2 className="text-lg font-bold sm:text-xl">Ventes mensuelles</h2>
      <div className="mt-7 flex h-64 gap-3 sm:h-96">
        <div className="relative w-7 shrink-0 text-right text-xs tabular-nums text-slate-500 sm:text-sm" aria-hidden>
          {scale.map((n) => (
            <span key={n} className="absolute right-0 translate-y-1/2" style={{ bottom: `${(n / top) * 100}%` }}>
              {n}
            </span>
          ))}
        </div>
        <div
          className="relative mr-2 flex-1 touch-pan-y rounded outline-none focus-visible:ring-4 focus-visible:ring-brand-100"
          tabIndex={0}
          role="group"
          aria-label="Ventes par mois. Utilisez les flèches pour parcourir les mois."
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
            <path d={`${line} L100,100 L0,100 Z`} className="fill-brand" fillOpacity={0.14} />
            <path d={line} fill="none" className="stroke-brand" strokeWidth={2} vectorEffect="non-scaling-stroke" />
          </svg>
          {active !== null && <span className="absolute inset-y-0 border-l border-slate-300" style={{ left: `${at[active].x}%` }} />}
          {at.map((p, i) => (
            <span
              key={points[i].full}
              className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-brand ${i === active ? "h-4 w-4" : "h-2.5 w-2.5"}`}
              style={{ left: `${p.x}%`, top: `${p.y}%` }}
            />
          ))}
          {current && active !== null && (
            <div
              className={`pointer-events-none absolute top-0 z-10 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm shadow-lg ${active > last / 2 ? "-translate-x-full -ml-3" : "ml-3"}`}
              style={{ left: `${at[active].x}%` }}
              aria-live="polite"
            >
              <strong className="block">
                {current.count} vente{current.count > 1 ? "s" : ""}
              </strong>
              <span className="block text-slate-600">{current.text}</span>
              <span className="block text-xs text-slate-500">{current.full}</span>
            </div>
          )}
        </div>
      </div>
      <div className="relative ml-10 mr-2 mt-3 h-5 text-xs text-slate-500 sm:text-sm" aria-hidden>
        {points.map((p, i) => (
          // Sur téléphone, un mois sur deux pour rester lisible.
          <span key={p.full} className={`absolute -translate-x-1/2 ${(last - i) % 2 ? "hidden sm:block" : ""}`} style={{ left: `${at[i].x}%` }}>
            {p.label}
          </span>
        ))}
      </div>
      <details className="mt-4 text-sm">
        <summary className="w-fit cursor-pointer text-xs font-semibold text-slate-500">Tableau</summary>
        <table className="mt-2 w-full text-left">
          <tbody>
            {points.map((p) => (
              <tr key={p.full} className="border-t border-slate-100">
                <th scope="row" className="py-1.5 font-normal text-slate-600">{p.full}</th>
                <td className="py-1.5 text-right tabular-nums">{p.count}</td>
                <td className="py-1.5 text-right font-semibold tabular-nums">{p.text}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  );
}
