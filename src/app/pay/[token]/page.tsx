import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AlertTriangle, Clock, FlaskConical, Smartphone } from "lucide-react";
import { Logo } from "@/components/logo";
import { canManageStore } from "@/lib/auth";
import { formatFCFA } from "@/lib/format";
import { canSimulatePayment, paymentMethodLabel, paymentsAreLive } from "@/lib/payments";
import { prisma } from "@/lib/prisma";
import { PayButtons } from "./pay-buttons";

export const metadata: Metadata = { title: "Paiement", robots: { index: false } };

export default async function PayPage({ params }: PageProps<"/pay/[token]">) {
  const { token } = await params;
  const order = await prisma.order.findUnique({
    where: { accessToken: token },
    include: {
      items: { select: { productName: true } },
      customer: { select: { firstName: true, phone: true } },
      store: { select: { name: true, slug: true, color: true, whatsapp: true } },
    },
  });
  if (!order) notFound();
  if (order.status === "COMPLETED") redirect(`/access/${token}`);

  const canSimulate = canSimulatePayment(await canManageStore(order.storeId));
  const failed = order.status === "FAILED";
  const isCard = order.paymentProvider === "CARD";

  return (
    <div className="min-h-screen bg-canvas px-4 py-10">
      <div className="mx-auto max-w-md">
        <div className="flex justify-center">
          <Logo />
        </div>

        <div className="card mt-6 overflow-hidden">
          <div className="border-b border-slate-100 p-6 text-center">
            <p className="text-sm text-slate-500">
              {order.store.name} · commande {order.reference}
            </p>
            <p className="mt-2 text-4xl font-extrabold tracking-tight">{formatFCFA(order.total)}</p>
            <p className="mt-1 text-sm text-slate-500">{order.items.map((i) => i.productName).join(", ")}</p>
            {order.discount > 0 && (
              <p className="mt-1 text-sm font-semibold text-emerald-600">Code promo : -{formatFCFA(order.discount)}</p>
            )}
          </div>

          <div className="space-y-5 p-6">
            {!paymentsAreLive() && (
              <div className="flex items-start gap-2 rounded-xl bg-sun-50 px-3 py-2.5 text-xs font-medium text-amber-800">
                <FlaskConical size={14} className="mt-0.5 shrink-0" />
                Mode test : ce paiement est simulé, aucun argent n&apos;est débité.
              </div>
            )}

            {failed ? (
              <div className="flex items-start gap-3 rounded-2xl border border-flame/20 bg-flame-50 p-4 text-sm text-flame">
                <AlertTriangle size={18} className="mt-0.5 shrink-0" />
                <p>
                  <strong>Le paiement a échoué.</strong> Aucun montant n&apos;a été débité. Vérifiez votre solde ou votre code, puis réessayez.
                </p>
              </div>
            ) : (
              <div className="flex items-start gap-3 rounded-2xl bg-slate-50 p-4 text-sm">
                <Smartphone size={20} className="mt-0.5 shrink-0 text-slate-500" />
                <p>
                  {isCard ? (
                    <>Paiement par <strong>carte bancaire</strong>.</>
                  ) : (
                    <>
                      Une demande de paiement <strong>{paymentMethodLabel(order.paymentProvider)}</strong> est envoyée au{" "}
                      <strong>{order.customer.phone}</strong>. Validez-la avec votre code secret sur votre téléphone.
                    </>
                  )}
                </p>
              </div>
            )}

            {canSimulate ? (
              <PayButtons token={token} color={order.store.color} retry={failed} />
            ) : (
              <div className="flex items-start gap-3 rounded-2xl border border-slate-200 p-4 text-sm text-slate-600">
                <Clock size={18} className="mt-0.5 shrink-0" />
                <p>
                  Le paiement en ligne ouvre très bientôt sur SADO. Votre commande <strong>{order.reference}</strong> est enregistrée :{" "}
                  {order.store.whatsapp ? "contactez le vendeur sur WhatsApp pour la finaliser." : "le vendeur pourra vous recontacter."}
                </p>
              </div>
            )}
          </div>
        </div>

        <p className="mt-6 text-center text-sm">
          <Link href={`/s/${order.store.slug}`} className="font-semibold text-slate-500 hover:text-ink">
            Retour à la boutique
          </Link>
        </p>
      </div>
    </div>
  );
}
