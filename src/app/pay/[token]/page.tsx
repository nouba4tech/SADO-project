import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AlertTriangle, Clock, FlaskConical, Smartphone } from "lucide-react";
import { Logo } from "@/components/logo";
import { canManageStore } from "@/lib/auth";
import { countryOptions } from "@/lib/countries";
import { formatFCFA, formatMoney } from "@/lib/format";
import { getRates } from "@/lib/fx";
import { CARD, canPayWithTestMoney, cardEnabled, paymentMethodLabel, paymentMode, quote } from "@/lib/payments";
import { prisma } from "@/lib/prisma";
import { PayButtons } from "./pay-buttons";
import { PaymentPanel } from "./payment-panel";

export const metadata: Metadata = { title: "Paiement", robots: { index: false } };

export default async function PayPage({ params }: PageProps<"/pay/[token]">) {
  const { token } = await params;
  const order = await prisma.order.findUnique({
    where: { accessToken: token },
    include: {
      items: { select: { productName: true } },
      payments: { orderBy: { createdAt: "desc" }, take: 1 },
      customer: { select: { firstName: true, phone: true, country: true } },
      store: { select: { name: true, slug: true, color: true, whatsapp: true } },
    },
  });
  if (!order) notFound();
  if (order.status === "COMPLETED") redirect(`/access/${token}`);

  const mode = paymentMode();
  const canPay = mode === "live" || canPayWithTestMoney(await canManageStore(order.storeId));
  const payment = order.payments[0] ?? null;
  const gateway = mode !== "simulation" && canPay;
  const failed = order.status === "FAILED";
  // Paiement en cours : la somme réellement demandée. Sinon, celle de l'opérateur choisi.
  const method = payment?.provider ?? order.paymentProvider;
  const country = payment?.country ?? order.customer.country ?? "TD";
  const rates = await getRates();
  const due =
    payment?.status === "PENDING"
      ? { fcfa: payment.amountFcfa, fee: payment.amountFcfa - order.total, amount: payment.amount, currency: payment.currency }
      : quote(order.total, country, method, rates);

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
            <p className="mt-2 text-4xl font-extrabold tracking-tight">{formatMoney(due.amount, due.currency)}</p>
            {due.fee > 0 && (
              <p className="mt-1 text-sm text-slate-500">
                {formatFCFA(order.total)} + {formatFCFA(due.fee)} de frais {paymentMethodLabel(method)}
              </p>
            )}
            <p className="mt-1 text-sm text-slate-500">{order.items.map((i) => i.productName).join(", ")}</p>
            {order.discount > 0 && (
              <p className="mt-1 text-sm font-semibold text-emerald-600">Code promo : -{formatFCFA(order.discount)}</p>
            )}
          </div>

          <div className="space-y-5 p-6">
            {mode !== "live" && (
              <div className="flex items-start gap-2 rounded-xl bg-sun-50 px-3 py-2.5 text-xs font-medium text-amber-800">
                <FlaskConical size={14} className="mt-0.5 shrink-0" />
                {mode === "sandbox" ? "Mode test : aucun argent n'est débité. Utilisez un numéro de test (Tchad : 235 00 00 00 01)." : "Mode test : ce paiement est simulé, aucun argent n'est débité."}
              </div>
            )}

            {gateway ? null : failed ? (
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
                  Paiement <strong>{paymentMethodLabel(order.paymentProvider)}</strong>
                  {order.paymentProvider !== CARD && (
                    <>
                      {" "}avec le numéro <strong>{order.customer.phone}</strong>
                    </>
                  )}
                  .
                </p>
              </div>
            )}

            {gateway ? (
              <PaymentPanel
                token={token}
                total={order.total}
                color={order.store.color}
                provider={method ?? ""}
                country={country}
                countries={countryOptions()}
                rates={rates}
                card={cardEnabled()}
                phone={payment?.phone ?? order.customer.phone}
                payment={
                  payment && {
                    id: payment.id,
                    pending: payment.status === "PENDING",
                    action: payment.actionType,
                    ussd: payment.actionUssd,
                    url: payment.actionUrl,
                    error: payment.error,
                  }
                }
              />
            ) : canPay ? (
              <PayButtons token={token} color={order.store.color} retry={failed} />
            ) : (
              <div className="flex items-start gap-3 rounded-2xl border border-slate-200 p-4 text-sm text-slate-600">
                <Clock size={18} className="mt-0.5 shrink-0" />
                <p>
                  Le paiement en ligne ouvre très bientôt sur SaDo. Votre commande <strong>{order.reference}</strong> est enregistrée :{" "}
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
