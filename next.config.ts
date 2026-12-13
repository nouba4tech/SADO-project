import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Cache Components est désactivé : les pages du tableau de bord lisent la
  // session et la base à chaque requête, le rendu dynamique classique suffit.
  cacheComponents: false,
  images: {
    // Images de couverture hébergées sur Vercel Blob.
    remotePatterns: [{ protocol: "https", hostname: "*.public.blob.vercel-storage.com", pathname: "/stores/**" }],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
