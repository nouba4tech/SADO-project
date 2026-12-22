"use client";

import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

// Pendant l'analyse automatique (quelques secondes) : la page se recharge seule
// jusqu'à la décision, pendant deux minutes au plus.
export function KycWaiting() {
  const router = useRouter();
  useEffect(() => {
    let tries = 0;
    const timer = setInterval(() => {
      if (++tries > 40) clearInterval(timer);
      else router.refresh();
    }, 3000);
    return () => clearInterval(timer);
  }, [router]);
  return (
    <p className="mt-2 flex items-center gap-2 text-sm text-slate-600" role="status">
      <Loader2 size={16} className="animate-spin text-brand" /> Vérification automatique en cours, quelques secondes…
    </p>
  );
}
