import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ExternalLink, Mail, MessageCircle } from "lucide-react";
import { ActionButton } from "@/components/action-button";
import { PageHeader, TestBadge } from "@/components/dashboard-ui";
import { appUrl } from "@/lib/app-url";
import { requireStore } from "@/lib/auth";
import { emailConfigured } from "@/lib/email";
import { formatDateTime, formatFCFA } from "@/lib/format";
import { whatsappLink } from "@/lib/links";
import { paymentMethodLabel } from "@/lib/payments";
import { prisma } from "@/lib/prisma";
import { countryName } from "@/lib/visits";
import { resendAccessEmail } from "../../orders-actions";

export const metadata: Metadata = { title: "Détail de la vente" };

function Row({ label, value, strong }: { label: string; value: React.ReactNode; strong?: boolean }) {
  return (
    <div className={`flex justify-between gap-4 py-2 text-sm ${strong ? "border-t border-slate-100 pt-3 text-base font-extrabold" : ""}`}>
      <dt className={strong ? "" : "text-slate-500"}>{label}</dt>
      <dd className="min-w-0 break-words text-right font-semibold">{value}</dd>
    </div>
  );
}

export default async function SalePage({ params }: PageProps<"/dashboard/[storeId]/sales/[orderId]">) {
  const { storeId, orderId } = await params;
  const { store } = await requireStore(storeId);
  const order = await prisma.order.findFirst({
    where: { id: orderId, storeId, status: "COMPLETED" },
    include: { customer: true, items: true, promotion: { select: { code: true } } },
  });
  if (!order) notFound();
  const { customer } = order;
  const accessLink = `${appUrl()}/access/${order.accessToken}`;
  const message = `Bonjour ${customer.firstName}, voici le lien d'accès à votre achat chez ${store.name} : ${accessLink}`;

  return (
    <div>
      <PageHeader
        title={`Vente ${order.reference}`}
        description={order.paidAt ? formatDateTime(order.paidAt) : undefined}
        back={{ href: `/dashboard/${storeId}/sales`, label: "Toutes les ventes" }}
      >
        <TestBadge test={order.test} />
      </PageHeader>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="card p-6">
          <h2 className="text-lg font-bold">Montant</h2>
          <dl className="mt-3">
            {order.items.map((i) => (
              <Row key={i.id} label={i.productName} value={formatFCFA(i.unitPrice)} />
            ))}
            {order.discount > 0 && <Row label={`Code promo${order.promotion ? ` ${order.promotion.code}` : ""}`} value={`-${formatFCFA(order.discount)}`} />}
            <Row label="Payé par le client" value={formatFCFA(order.total + order.paymentFee)} />
            {order.paymentFee > 0 && <Row label="Frais Mobile Money" value={`-${formatFCFA(order.paymentFee)}`} />}
            <Row label="Commission SaDo" value={`-${formatFCFA(order.fees)}`} />
            <Row label="Vous recevez" value={formatFCFA(order.sellerAmount)} strong />
          </dl>
        </section>

        <section className="card p-6">
          <h2 className="text-lg font-bold">Client</h2>
          <dl className="mt-3">
            <Row label="Nom" value={`${customer.firstName} ${customer.lastName}`} />
            <Row label="E-mail" value={customer.email} />
            <Row label="Téléphone" value={customer.phone} />
            <Row label="Pays" value={countryName(customer.country)} />
            <Row label="Paiement" value={order.total > 0 ? paymentMethodLabel(order.paymentProvider) : "Gratuit"} />
            <Row label="Source" value={order.source ?? "Directe"} />
          </dl>
        </section>

        <section className="card p-6 lg:col-span-2">
          <h2 className="text-lg font-bold">Renvoyer l&apos;accès au client</h2>
          <p className="mt-1 text-sm text-slate-500">Ce lien est personnel : il ouvre les fichiers achetés.</p>
          <div className="mt-4 flex flex-wrap items-start gap-3">
            <a href={whatsappLink(customer.phone, message)} target="_blank" rel="noopener noreferrer" className="btn-primary">
              <MessageCircle size={16} /> Envoyer par WhatsApp
            </a>
            {emailConfigured() && (
              <ActionButton action={resendAccessEmail.bind(null, storeId, order.id)}>
                <Mail size={16} /> Envoyer par e-mail
              </ActionButton>
            )}
            <a href={accessLink} target="_blank" rel="noopener noreferrer" className="btn-outline">
              <ExternalLink size={16} /> Ouvrir la page
            </a>
          </div>
        </section>
      </div>
    </div>
  );
}
