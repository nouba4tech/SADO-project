"use client";

import { Loader2 } from "lucide-react";
import { useState, useTransition, type ReactNode } from "react";

type Result = { error?: string; success?: string } | void;

// Bouton qui lance une Server Action, avec confirmation facultative et message de retour.
export function ActionButton({
  action,
  confirm: question,
  className = "btn-outline",
  children,
  label,
}: {
  action: () => Promise<Result>;
  confirm?: string;
  className?: string;
  children: ReactNode;
  label?: string;
}) {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<Result>();
  return (
    <span className="inline-flex flex-col items-end gap-1">
      <button
        type="button"
        disabled={pending}
        aria-label={label}
        title={label}
        className={className}
        onClick={() => {
          if (question && !window.confirm(question)) return;
          start(async () => setResult(await action()));
        }}
      >
        {pending ? <Loader2 size={16} className="animate-spin" /> : children}
      </button>
      {result?.error && <span className="max-w-60 text-right text-xs font-medium text-flame">{result.error}</span>}
      {result?.success && <span className="max-w-60 text-right text-xs font-medium text-emerald-600">{result.success}</span>}
    </span>
  );
}
