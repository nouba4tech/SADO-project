import { upload } from "@vercel/blob/client";
import { UPLOAD_RULES, formatBytes, safeFileName, uploadFolder, type UploadKind } from "@/lib/uploads";

// Envoi direct navigateur -> Vercel Blob, avec suivi de progression.

export function checkFile(file: File, kind: UploadKind): string | null {
  const rules = UPLOAD_RULES[kind];
  if (file.size > rules.maxBytes) return `« ${file.name} » dépasse ${formatBytes(rules.maxBytes)}.`;
  if (rules.contentTypes && !rules.contentTypes.includes(file.type)) return "Format non pris en charge : utilisez JPG, PNG ou WebP.";
  return null;
}

export async function uploadFile(
  file: File,
  target: { storeId: string; productId?: string; kind: UploadKind },
  onProgress: (percentage: number) => void,
) {
  const pathname = `${uploadFolder(target.storeId, target.productId ?? "", target.kind)}/${safeFileName(file.name)}`;
  try {
    return await upload(pathname, file, {
      access: "public",
      handleUploadUrl: "/api/upload",
      clientPayload: JSON.stringify(target),
      contentType: file.type || undefined,
      multipart: file.size > 50 * 1024 * 1024,
      onUploadProgress: ({ percentage }) => onProgress(percentage),
    });
  } catch (error) {
    console.error(error);
    const message = error instanceof Error ? error.message : "";
    if (message.includes("client token")) {
      throw new Error("Envoi refusé : le stockage de fichiers n'est peut-être pas configuré. Réessayez plus tard.");
    }
    throw new Error("L'envoi a échoué. Vérifiez votre connexion et réessayez.");
  }
}
