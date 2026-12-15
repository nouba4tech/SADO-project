import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Bookmark, CheckCircle2, Download, ExternalLink, FileText, MessageCircle, Store } from "lucide-react";
import { formatDate, formatFCFA, initials } from "@/lib/format";
import { whatsappLink } from "@/lib/links";
import { prisma } from "@/lib/prisma";
import { formatBytes } from "@/lib/uploads";
import { ReviewForm } from "./review-form";

// Page d'accès de l'acheteur : confirmation, message du vendeur et fichiers.
// Son adresse contient un jeton secret : c'est le "reçu" de l'acheteur.

export const metadata: Metadata = { title: "Votre achat", robots: { index: false, follow: false } };

export default async function AccessPage({ params }: PageProps<"/access/[token]">) {
  const { token } = await params;
  const order = await prisma.order.findUnique({
    where: { accessToken: token },
    include: {
      customer: { select: { firstName: true, email: true } },
      store: { select: { name: true, slug: true, color: true, logoUrl: true, whatsapp: true, contactEmail: true, showReviews: true } },
      items: {
        include: {
          product: {
            select: {
              name: true,
              type: true,
              coverUrl: true,
              afterSaleAction: true,
              afterSaleMessage: true,
              afterSaleUrl: true,
              files: { orderBy: { createdAt: "asc" }, select: { id: true, name: true, size: true } },
            },
          },
        },
      },
    },
  });
  if (!order) notFound();
  if (order.status !== "COMPLETED") redirect(`/pay/${token}`);

  const { store } = order;
  const reviews = store.showReviews
    ? await prisma.review.findMany({
        where: { customerId: order.customerId, productId: { in: order.items.map((i) => i.productId) } },
        select: { productId: true, rating: true, comment: true },
      })
    : [];

  return (
    <div className="min-h-screen bg-canvas">
      <header className="border-b border-slate-100 bg-white">
        <div className="mx-auto flex h-16 max-w-3xl items-center gap-3 px-6">
          <Link href={`/s/${store.slug}`} className="flex items-center gap-3">
            <span className="grid h-9 w-9 place-items-center overflow-hidden rounded-xl text-sm font-bold text-white" style={{ background: store.color }}>
              {store.logoUrl ? <Image src={store.logoUrl} alt="" width={36} height={36} /> : initials(store.name)}
            </span>
            <span className="font-bold">{store.name}</span>
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-6 py-10">
        <div className="text-center">
          <span className="inline-grid h-16 w-16 place-items-center rounded-full bg-emerald-100 text-emerald-600">
            <CheckCircle2 size={34} />
          </span>
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight">Merci {order.customer.firstName} !</h1>
          <p className="mt-2 text-slate-600">
            {order.total > 0 ? `Votre paiement de ${formatFCFA(order.total)} est confirmé.` : "Votre commande est confirmée."}
          </p>
          <p className="mt-1 text-sm text-slate-500">
            Commande {order.reference} · {order.paidAt ? formatDate(order.paidAt) : ""}
          </p>
        </div>

        <div className="mt-6 flex items-start gap-3 rounded-2xl border border-brand-100 bg-brand-50 px-4 py-3 text-sm text-brand-800">
          <Bookmark size={18} className="mt-0.5 shrink-0" />
          <p>
            <strong>Gardez cette page</strong> (ajoutez-la à vos favoris) : elle vous donne accès à votre achat à tout moment.
          </p>
        </div>

        <div className="mt-6 space-y-6">
          {order.items.map((item) => {
            const p = item.product;
            return (
              <section key={item.id} className="card overflow-hidden">
                <div className="flex items-center gap-4 border-b border-slate-100 p-5">
                  <span className="relative grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-xl bg-slate-100">
                    {p.coverUrl ? <Image src={p.coverUrl} alt="" fill sizes="64px" className="object-cover" /> : <Store size={22} className="text-slate-300" />}
                  </span>
                  <div>
                    <p className="font-bold">{item.productName}</p>
                    <p className="text-sm text-slate-500">{item.unitPrice > 0 ? formatFCFA(item.unitPrice) : "Gratuit"}</p>
                  </div>
                </div>

                <div className="space-y-5 p-5">
                  {p.afterSaleAction === "REDIRECT" && p.afterSaleUrl ? (
                    <a
                      href={p.afterSaleUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex w-full items-center justify-center gap-2 rounded-2xl px-6 py-4 text-base font-bold text-white transition hover:opacity-90"
                      style={{ background: store.color }}
                    >
                      <ExternalLink size={18} /> Accéder à mon contenu
                    </a>
                  ) : (
                    p.afterSaleMessage && (
                      <div className="whitespace-pre-line rounded-2xl bg-slate-50 p-4 text-sm leading-relaxed text-slate-700">{p.afterSaleMessage}</div>
                    )
                  )}

                  {p.files.length > 0 && (
                    <div>
                      <h2 className="text-sm font-bold">Vos fichiers</h2>
                      <ul className="mt-3 divide-y divide-slate-100 rounded-2xl border border-slate-200">
                        {p.files.map((file) => (
                          <li key={file.id} className="flex items-center gap-3 px-4 py-3">
                            <FileText size={18} className="shrink-0 text-slate-400" />
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-sm font-semibold">{file.name}</span>
                              <span className="block text-xs text-slate-500">{formatBytes(file.size)}</span>
                            </span>
                            <a
                              href={`/access/${token}/download/${file.id}`}
                              className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-bold text-white"
                              style={{ background: store.color }}
                            >
                              <Download size={16} /> Télécharger
                            </a>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {p.type === "SERVICE" && p.afterSaleAction !== "REDIRECT" && !p.afterSaleMessage && (
                    <p className="text-sm text-slate-600">{store.name} va vous contacter pour organiser la prestation.</p>
                  )}

                  {store.showReviews && (
                    <ReviewForm token={token} productId={item.productId} color={store.color} review={reviews.find((r) => r.productId === item.productId)} />
                  )}
                </div>
              </section>
            );
          })}
        </div>

        {(store.whatsapp || store.contactEmail) && (
          <div className="mt-8 text-center text-sm text-slate-500">
            Une question sur votre achat ?{" "}
            {store.whatsapp ? (
              <a
                href={whatsappLink(store.whatsapp, `Bonjour, j'ai une question sur ma commande ${order.reference}.`)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-ink hover:underline"
              >
                <MessageCircle size={14} /> Écrire au vendeur
              </a>
            ) : (
              <a href={`mailto:${store.contactEmail}?subject=Commande ${order.reference}`} className="font-semibold text-ink hover:underline">
                {store.contactEmail}
              </a>
            )}
          </div>
        )}
      </main>

      <footer className="border-t border-slate-100 py-8 text-center text-sm text-slate-500">
        Paiement sécurisé par{" "}
        <Link href="/" className="font-bold text-brand">
          SADO
        </Link>
      </footer>
    </div>
  );
}
