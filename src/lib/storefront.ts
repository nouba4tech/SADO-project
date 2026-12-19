// Modèles de vitrine proposés aux vendeurs (Paramètres > Boutique).
export const TEMPLATES = [
  { id: "classique", label: "Classique", text: "Vos produits en grille, avec leur image." },
  { id: "vitrine", label: "Vitrine", text: "Une grande bannière à votre couleur, puis la grille." },
  { id: "liens", label: "Liens", text: "Une liste simple, idéale depuis TikTok ou WhatsApp." },
] as const;

// Le vendeur a-t-il branché un outil de mesure publicitaire ?
export function hasPixel(store: { facebookPixel: string | null; googleAnalytics: string | null; tiktokPixel: string | null }) {
  return Boolean(store.facebookPixel || store.googleAnalytics || store.tiktokPixel);
}

// Texte noir ou blanc selon la couleur de fond choisie par le vendeur (jaune, par exemple).
export function textOn(hex: string) {
  const channel = (i: number) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const luminance = 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
  return luminance > 0.4 ? "#0F172A" : "#FFFFFF";
}

// Couleur du vendeur utilisée pour du texte sur fond blanc : noire si elle est trop claire pour être lue.
export const accent = (hex: string) => (textOn(hex) === "#FFFFFF" ? hex : "#0F172A");
