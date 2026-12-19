"use client";

import { useEffect, useState } from "react";

type Props = { storeId: string; event: "PageView" | "ViewContent" | "InitiateCheckout" | "Purchase"; productId?: string; value?: number; reference?: string };

// Identifiants de clic publicitaire, nécessaires pour attribuer la vente à la bonne publicité.
const CLICK_IDS = ["fbclid", "gclid", "ttclid", "utm_source", "utm_medium", "utm_campaign", "utm_content"];

// Signale un événement aux outils publicitaires du vendeur (voir src/app/api/pixel).
export function Pixel({ storeId, event, productId, value, reference }: Props) {
  const [src, setSrc] = useState<string>();
  useEffect(() => {
    const timer = setTimeout(() => {
      // Un achat n'est signalé qu'une fois, même si le client rouvre sa page.
      if (reference) {
        try {
          const key = `sado-achat-${reference}`;
          if (localStorage.getItem(key)) return;
          localStorage.setItem(key, "1");
        } catch {
          return;
        }
      }
      const query = new URLSearchParams({ e: event, ...(productId ? { p: productId } : {}), ...(value ? { v: String(value) } : {}), ...(reference ? { r: reference } : {}) });
      const here = new URLSearchParams(location.search);
      if (event !== "Purchase") for (const id of CLICK_IDS) if (here.get(id)) query.set(id, here.get(id)!.slice(0, 500));
      setSrc(`/api/pixel/${storeId}?${query}`);
    }, 300);
    return () => clearTimeout(timer);
  }, [storeId, event, productId, value, reference]);
  if (!src) return null;
  return <iframe src={src} title="Mesure d'audience" aria-hidden tabIndex={-1} referrerPolicy="no-referrer" className="pointer-events-none absolute left-0 top-0 h-px w-px border-0 opacity-0" />;
}
