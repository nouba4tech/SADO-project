import { getDownloadUrl } from "@vercel/blob";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// Téléchargement d'un fichier acheté : vérifie que la commande est payée et
// que le fichier appartient bien à un produit de cette commande, puis renvoie
// vers le fichier (forcé en téléchargement). L'adresse n'apparaît jamais avant l'achat.
export async function GET(_request: Request, ctx: RouteContext<"/access/[token]/download/[fileId]">) {
  const { token, fileId } = await ctx.params;

  const order = await prisma.order.findUnique({
    where: { accessToken: token },
    select: { status: true, items: { select: { productId: true } } },
  });
  if (!order || order.status !== "COMPLETED") {
    return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
  }

  const file = await prisma.productFile.findFirst({
    where: { id: fileId, productId: { in: order.items.map((i) => i.productId) } },
    select: { path: true },
  });
  if (!file) return NextResponse.json({ error: "Fichier introuvable." }, { status: 404 });

  const response = NextResponse.redirect(getDownloadUrl(file.path), 302);
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  return response;
}
