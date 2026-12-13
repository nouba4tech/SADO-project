import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Cache Components est désactivé : les pages du tableau de bord lisent la
  // session et la base à chaque requête, le rendu dynamique classique suffit.
  cacheComponents: false,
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
