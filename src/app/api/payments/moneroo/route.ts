import { after } from "next/server";
import { syncPayment } from "@/lib/gateway";
import { validCardSignature } from "@/lib/moneroo";
import { prisma } from "@/lib/prisma";

// Notifications de Moneroo (cartes). Le message sert seulement de signal : le statut est
// relu chez Moneroo avant de valider quoi que ce soit.
export async function POST(request: Request) {
  const raw = await request.text();
  if (!validCardSignature(request.headers.get("x-moneroo-signature"), raw)) return new Response(null, { status: 403 });
  let id: unknown;
  try {
    id = (JSON.parse(raw) as { data?: { id?: unknown } }).data?.id;
  } catch {
    return new Response(null, { status: 400 });
  }
  const payment = typeof id === "string" ? await prisma.payment.findFirst({ where: { externalId: id, gateway: "MONEROO" }, select: { id: true } }) : null;
  if (payment) {
    after(async () => {
      await syncPayment(payment.id);
      // Lecture limitée à une toutes les 3 secondes : on repasse pour ne rien manquer.
      await new Promise((resolve) => setTimeout(resolve, 3500));
      await syncPayment(payment.id);
    });
  }
  return new Response(null, { status: 200 });
}
