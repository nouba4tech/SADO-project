import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { UPLOAD_RULES, uploadFolder } from "@/lib/uploads";

// Délivre au navigateur un jeton d'upload Vercel Blob, limité au produit
// du vendeur connecté. L'enregistrement en base se fait ensuite par une
// Server Action (voir products/actions.ts), ce qui marche aussi en local.

const payloadSchema = z.object({
  storeId: z.string().min(1),
  productId: z.string().min(1),
  kind: z.enum(["cover", "file"]),
});

export async function POST(request: Request) {
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return NextResponse.json({ error: "Le stockage de fichiers n'est pas configuré (BLOB_READ_WRITE_TOKEN)." }, { status: 503 });
  }

  const body = (await request.json()) as HandleUploadBody;

  try {
    const result = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        const user = await getCurrentUser();
        if (!user) throw new Error("Connectez-vous pour envoyer un fichier.");

        const payload = payloadSchema.parse(JSON.parse(clientPayload ?? "{}"));
        const product = await prisma.product.findFirst({
          where: { id: payload.productId, storeId: payload.storeId, store: { ownerId: user.id } },
          select: { id: true },
        });
        if (!product) throw new Error("Produit introuvable.");
        if (!pathname.startsWith(`${uploadFolder(payload.storeId, payload.productId, payload.kind)}/`)) {
          throw new Error("Emplacement de fichier refusé.");
        }

        const rules = UPLOAD_RULES[payload.kind];
        return {
          allowedContentTypes: rules.contentTypes,
          maximumSizeInBytes: rules.maxBytes,
          addRandomSuffix: true,
        };
      },
    });
    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Envoi impossible.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
