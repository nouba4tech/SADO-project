import path from "node:path";

// Compatibilité avec les anciens téléphones. Tailwind 4 vise les navigateurs de 2023 et
// plus : sans les deux dernières étapes, les plus anciens ignorent toute la mise en page.
const config = {
  plugins: {
    "@tailwindcss/postcss": {},
    [path.join(process.cwd(), "postcss-defaults.cjs")]: {},
    "@csstools/postcss-cascade-layers": {},
  },
};
export default config;
