"use client";

import { useTransition } from "react";
import { CheckCircle2, Loader2, XCircle } from "lucide-react";
import { simulatePayment } from "./actions";
import { textOn } from "@/lib/storefront";

export function PayButtons({ token, color, retry }: { token: string; color: string; retry: boolean }) {
  const [pending, start] = useTransition();
  return (
    <div className="space-y-3">
      <button
        type="button"
        disabled={pending}
        onClick={() => start(() => simulatePayment(token, true))}
        className="flex w-full items-center justify-center gap-2 rounded-2xl px-6 py-4 text-base font-bold text-white transition hover:opacity-90 disabled:opacity-60"
        style={{ background: color, color: textOn(color) }}
      >
        {pending ? <Loader2 size={18} className="animate-spin" /> : <CheckCircle2 size={18} />}
        {retry ? "Réessayer : simuler un paiement réussi" : "Simuler un paiement réussi"}
      </button>
      {!retry && (
        <button
          type="button"
          disabled={pending}
          onClick={() => start(() => simulatePayment(token, false))}
          className="btn-outline w-full py-3"
        >
          <XCircle size={18} /> Simuler un échec
        </button>
      )}
    </div>
  );
}
