import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { accessibleBy, getCurrentUser, needsEmailCheck } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { TOO_MANY, allow } from "@/lib/rate-limit";
import { UPLOAD_RULES, uploadFolder } from "@/lib/uploads";

// Délivre au navigateur un jeton d'upload Vercel Blob, limité au produit
// du vendeur connecté. L'enregistrement en base se fait ensuite par une
// Server Action (voir products/actions.ts), ce qui marche aussi en local.

const payloadSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.enum(["cover", "file"]), storeId: z.string().min(1), productId: z.string().min(1) }),
  z.object({ kind: z.literal("logo"), storeId: z.string().min(1) }),
]);

export async function POST(request: Request) {
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return NextResponse.json({ error: "Le stockage de fichiers n'est pas configuré (BLOB_READ_WRITE_TOKEN)." }, { status: 503 });
  }

  try {
    const body = (await request.json()) as HandleUploadBody;
    const result = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        const user = await getCurrentUser();
        if (!user) throw new Error("Connectez-vous pour envoyer un fichier.");
        if (needsEmailCheck(user)) throw new Error("Confirmez d'abord votre adresse e-mail.");
        if (!(await allow("upload", user.id, 100, 60 * 60))) throw new Error(TOO_MANY);

        const payload = payloadSchema.parse(JSON.parse(clientPayload ?? "{}"));
        const productId = payload.kind === "logo" ? "" : payload.productId;
        if (payload.kind === "logo") {
          const owned = await prisma.store.count({ where: { id: payload.storeId, ownerId: user.id } });
          if (!owned) throw new Error("Boutique introuvable.");
        } else {
          const product = await prisma.product.findFirst({
            where: { id: productId, storeId: payload.storeId, store: accessibleBy(user.id) },
            select: { id: true },
          });
          if (!product) throw new Error("Produit introuvable.");
        }
        if (!pathname.startsWith(`${uploadFolder(payload.storeId, productId, payload.kind)}/`)) {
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
