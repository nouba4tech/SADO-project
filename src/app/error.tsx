"use client";

import { useEffect } from "react";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="grid min-h-screen place-items-center bg-canvas px-6 text-center">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight">Une erreur est survenue</h1>
        <p className="mt-2 text-slate-600">Vérifiez votre connexion, puis réessayez.</p>
        <button type="button" onClick={() => retry()} className="btn-primary mt-6">Réessayer</button>
      </div>
    </main>
  );
}
