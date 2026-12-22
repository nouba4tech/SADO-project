import type { NextConfig } from "next";

const FACE_FILES = [
  "./node_modules/@vladmandic/human/dist/human.node-wasm.js",
  "./node_modules/@vladmandic/human/models/{blazeface,facemesh,faceres}.{json,bin}",
  "./node_modules/@tensorflow/tfjs-backend-wasm/dist/*.wasm",
];

const nextConfig: NextConfig = {
  // Cache Components est désactivé : les pages du tableau de bord lisent la
  // session et la base à chaque requête, le rendu dynamique classique suffit.
  cacheComponents: false,
  poweredByHeader: false,
  // Reconnaissance faciale des dossiers d'identité : bibliothèques chargées telles quelles
  // par Node, avec leurs modèles et le moteur WebAssembly, dans les seules fonctions concernées.
  serverExternalPackages: ["@vladmandic/human", "@tensorflow/tfjs-core", "@tensorflow/tfjs-converter", "@tensorflow/tfjs-backend-wasm"],
  outputFileTracingIncludes: {
    "/api/kyc": FACE_FILES,
    "/admin/kyc/*": FACE_FILES,
    "/api/cron/recovery": FACE_FILES,
  },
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
