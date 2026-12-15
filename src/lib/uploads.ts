// Règles d'upload partagées entre le navigateur et le serveur.
// Les fichiers vont directement du navigateur vers Vercel Blob : le serveur
// ne fait que délivrer un jeton limité (type, taille, dossier).

export type UploadKind = "cover" | "file" | "logo";

export const UPLOAD_RULES: Record<UploadKind, { maxBytes: number; contentTypes?: string[]; accept?: string }> = {
  cover: {
    maxBytes: 5 * 1024 * 1024,
    contentTypes: ["image/jpeg", "image/png", "image/webp", "image/gif"],
    accept: "image/jpeg,image/png,image/webp,image/gif",
  },
  logo: {
    maxBytes: 2 * 1024 * 1024,
    contentTypes: ["image/jpeg", "image/png", "image/webp"],
    accept: "image/jpeg,image/png,image/webp",
  },
  file: {
    maxBytes: 500 * 1024 * 1024,
  },
};

export function uploadFolder(storeId: string, productId: string, kind: UploadKind) {
  if (kind === "logo") return `stores/${storeId}/logo`;
  return `stores/${storeId}/products/${productId}/${kind === "cover" ? "covers" : "files"}`;
}

// "Mon Guide (v2).pdf" -> "mon-guide-v2.pdf" : noms sûrs pour une URL.
export function safeFileName(name: string) {
  const dot = name.lastIndexOf(".");
  const base = (dot > 0 ? name.slice(0, dot) : name)
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  const ext = dot > 0 ? name.slice(dot + 1).toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 10) : "";
  return `${base || "fichier"}${ext ? `.${ext}` : ""}`;
}

export function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} Ko`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1).replace(".", ",")} Mo`;
  return `${(bytes / 1024 / 1024 / 1024).toFixed(2).replace(".", ",")} Go`;
}
