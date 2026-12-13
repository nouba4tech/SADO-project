import type { LucideIcon } from "lucide-react";

// Écran provisoire pour les sections prévues dans les phases suivantes.
export function ComingSoon({
  title,
  description,
  phase,
  icon: Icon,
}: {
  title: string;
  description: string;
  phase: number;
  icon: LucideIcon;
}) {
  return (
    <div>
      <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{title}</h1>
      <div className="card mt-6 flex flex-col items-center px-6 py-16 text-center">
        <span className="grid h-14 w-14 place-items-center rounded-2xl bg-brand-50 text-brand">
          <Icon size={26} />
        </span>
        <p className="mt-5 max-w-md text-slate-600">{description}</p>
        <span className="mt-4 rounded-full bg-sun-50 px-3 py-1 text-xs font-bold text-amber-700">Arrive en phase {phase}</span>
      </div>
    </div>
  );
}
