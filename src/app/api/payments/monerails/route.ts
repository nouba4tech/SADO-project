import { after } from "next/server";
import { syncPayment, webhookSecret } from "@/lib/gateway";
import { validSignature } from "@/lib/monerails";
import { prisma } from "@/lib/prisma";
import { processWithdrawal } from "@/lib/withdrawals";

// Notifications de Monerails. Même signé, le message sert seulement de signal : le
// statut est ensuite relu chez Monerails avant de valider quoi que ce soit.
export async function POST(request: Request) {
  const raw = await request.text();
  const secret = await webhookSecret();
  if (!secret || !validSignature(request.headers.get("monerail-signature"), raw, secret)) return new Response(null, { status: 401 });

  let event: { type?: string; data?: { object?: { id?: unknown; client_reference?: unknown } } };
  try {
    event = JSON.parse(raw);
  } catch {
    return new Response(null, { status: 400 });
  }
  const object = event.data?.object;
  const externalId = typeof object?.id === "string" ? object.id : "";
  const reference = typeof object?.client_reference === "string" ? object.client_reference : "";

  if (event.type?.startsWith("collection.")) {
    const payment = await prisma.payment.findFirst({ where: { OR: [{ externalId }, { id: reference }] }, select: { id: true } });
    if (payment) {
      // Réponse immédiate au prestataire, traitement juste après.
      after(() => settle(() => syncPayment(payment.id)));
    }
  } else if (event.type?.startsWith("payout.")) {
    const withdrawal = await prisma.withdrawal.findFirst({ where: { OR: [{ externalId }, { id: reference.split("-")[0] }] }, select: { id: true } });
    if (withdrawal) {
      // Le message arrive parfois juste après l'envoi : on lève le délai anti-doublon.
      await prisma.withdrawal.updateMany({ where: { id: withdrawal.id, externalId: { not: null } }, data: { lastTryAt: null } });
      after(() => settle(() => processWithdrawal(withdrawal.id)));
    }
  }
  return new Response(null, { status: 200 });
}

// La lecture d'un paiement est limitée à une toutes les 3 secondes : on passe une
// seconde fois pour ne pas manquer un statut final arrivé entre-temps.
async function settle(task: () => Promise<unknown>) {
  await task();
  await new Promise((resolve) => setTimeout(resolve, 3500));
  await task();
}
