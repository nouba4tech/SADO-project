import "server-only";
import { del } from "@vercel/blob";

// Seules les URL de notre stockage Vercel Blob sont acceptées en base.
function isBlobIn(value: string, folder: string) {
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      url.hostname.endsWith(".blob.vercel-storage.com") &&
      url.pathname.startsWith(folder)
    );
  } catch {
    return false;
  }
}

export function isBlobUrl(value: string, storeId: string, productId: string) {
  return isBlobIn(value, `/stores/${storeId}/products/${productId}/`);
}

export function isLogoUrl(value: string, storeId: string) {
  return isBlobIn(value, `/stores/${storeId}/logo/`);
}

// Suppression "au mieux" : un fichier orphelin ne doit jamais bloquer l'utilisateur.
export async function deleteBlobs(urls: (string | null | undefined)[]) {
  const list = urls.filter((u): u is string => Boolean(u) && u!.includes(".blob.vercel-storage.com"));
  if (list.length === 0 || !process.env.BLOB_READ_WRITE_TOKEN) return;
  try {
    await del(list);
  } catch (error) {
    console.error("Suppression Blob impossible", error);
  }
}
