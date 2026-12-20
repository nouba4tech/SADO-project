import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Cache Components est désactivé : les pages du tableau de bord lisent la
  // session et la base à chaque requête, le rendu dynamique classique suffit.
  cacheComponents: false,
  poweredByHeader: false,
  // La politique de contenu (CSP), qui change à chaque requête, est dans src/proxy.ts.
  async headers() {
    return [
      // Seule la page de suivi publicitaire s'affiche dans un cadre, et uniquement chez SADO.
      { source: "/((?!api/pixel/).*)", headers: [{ key: "X-Frame-Options", value: "DENY" }] },
      {
        source: "/(.*)",
        headers: [
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=(), payment=(), usb=()" },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
        ],
      },
    ];
  },
  images: {
    // Images de couverture hébergées sur Vercel Blob.
    remotePatterns: [{ protocol: "https", hostname: "*.public.blob.vercel-storage.com", pathname: "/stores/**" }],
  },
};

export default nextConfig;
