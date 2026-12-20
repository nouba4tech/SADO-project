import { requireAdmin } from "@/lib/auth";
import { decryptBytes } from "@/lib/crypto";
import { KYC_FILES } from "@/lib/kyc-fields";
import { prisma } from "@/lib/prisma";

// Photo d'un dossier, déchiffrée à la volée pour l'administrateur seulement.
export async function GET(_: Request, { params }: { params: Promise<{ id: string; kind: string }> }) {
  await requireAdmin();
  const { id, kind } = await params;
  const name = Object.values(KYC_FILES).find((k) => k === kind);
  const file = name && (await prisma.kycFile.findUnique({ where: { kycId_kind: { kycId: id, kind: name } } }));
  const image = file && decryptBytes(file.data);
  if (!image) return new Response("Introuvable", { status: 404 });
  return new Response(image, { headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, no-store", "Content-Disposition": "inline" } });
}
