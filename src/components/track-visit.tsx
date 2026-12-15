"use client";

import { useEffect } from "react";

// Signale une visite à /api/track (statistiques du vendeur).
export function TrackVisit({ storeId, productId }: { storeId: string; productId?: string }) {
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const body = JSON.stringify({
      storeId,
      productId,
      path: location.pathname.slice(0, 200),
      source: (params.get("src") ?? params.get("utm_source") ?? "").slice(0, 60),
      referrer: document.referrer.slice(0, 500),
    });
    fetch("/api/track", { method: "POST", body, keepalive: true, headers: { "Content-Type": "application/json" } }).catch(() => {});
  }, [storeId, productId]);
  return null;
}
