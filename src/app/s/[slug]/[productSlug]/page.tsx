import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, CalendarCheck, Download, FileText, MessageCircle, ShieldCheck, Smartphone, Store, Zap } from "lucide-react";
import { LegalLinks } from "@/components/legal-links";
import { Stars } from "@/components/stars";
import { Pixel } from "@/components/pixel";
import { TrackVisit } from "@/components/track-visit";
import { canManageStore } from "@/lib/auth";
import { formatDate, formatFCFA, initials } from "@/lib/format";
import { whatsappLink } from "@/lib/links";
import { cardEnabled } from "@/lib/payments";
import { prisma } from "@/lib/prisma";
import { accent, hasPixel, textOn } from "@/lib/storefront";
import { movedOrNotFound } from "@/lib/store-moved";

// Page publique d'un produit.

async function getProduct(slug: string, productSlug: string) {
  const product = await prisma.product.findFirst({
    where: { slug: productSlug, store: { slug, suspendedAt: null } },
    include: {
      store: { select: { id: true, name: true, slug: true, color: true, logoUrl: true, whatsapp: true, showReviews: true, facebookPixel: true, googleAnalytics: true, tiktokPixel: true } },
      _count: { select: { files: true } },
    },
  });
  if (!product) return null;
  if (product.status === "PUBLISHED") return { product, preview: false };

  // Un brouillon n'est visible que par l'équipe de la boutique (aperçu).
  return (await canManageStore(product.storeId)) ? { product, preview: true } : null;
}

export async function generateMetadata({ params }: PageProps<"/s/[slug]/[productSlug]">): Promise<Metadata> {
  const { slug, productSlug } = await params;
  const product = await prisma.product.findFirst({
    where: { slug: productSlug, status: "PUBLISHED", store: { slug, suspendedAt: null } },
    select: { name: true, description: true, coverUrl: true, store: { select: { name: true } } },
  });
  if (!product) return {};
  const description = product.description.slice(0, 160) || `${product.name}, par ${product.store.name}`;
  return {
    title: `${product.name} · ${product.store.name}`,
    description,
    openGraph: { title: product.name, description, images: product.coverUrl ? [product.coverUrl] : undefined },
  };
}

export default async function ProductPage({ params, searchParams }: PageProps<"/s/[slug]/[productSlug]">) {
  const { slug, productSlug } = await params;
  const { promo } = await searchParams;
  const found = await getProduct(slug, productSlug);
  if (!found) return movedOrNotFound(slug, `/${productSlug}`);
  const { product, preview } = found;
  const { store } = product;

  const reviewFilter = { productId: product.id, approved: true };
  const [reviews, rating] = store.showReviews
    ? await Promise.all([
        prisma.review.findMany({ where: reviewFilter, orderBy: { createdAt: "desc" }, take: 20 }),
        prisma.review.aggregate({ where: reviewFilter, _avg: { rating: true }, _count: true }),
      ])
    : [[], null];

  const discount =
    product.pricingType === "FIXED" && product.comparePrice && product.comparePrice > product.price
      ? Math.round((1 - product.price / product.comparePrice) * 100)
      : null;

  return (
    <div className="min-h-screen bg-white">
      {!preview && <TrackVisit storeId={store.id} productId={product.id} />}
      {!preview && hasPixel(store) && <Pixel storeId={store.id} event="ViewContent" productId={product.id} value={product.price} />}
      {preview && (
        <div className="bg-sun px-4 py-2 text-center text-sm font-semibold text-ink">
          Aperçu d&apos;un brouillon : seul vous voyez cette page.{" "}
          <Link href={`/dashboard/${store.id}/products/${product.id}`} className="underline">
            Retour à l&apos;édition
          </Link>
        </div>
      )}

      <header className="border-b border-slate-100">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-6">
          <Link href={`/s/${store.slug}`} className="flex items-center gap-3">
            <span className="grid h-9 w-9 place-items-center overflow-hidden rounded-xl text-sm font-bold text-white" style={{ background: store.color, color: textOn(store.color) }}>
              {store.logoUrl ? <Image src={store.logoUrl} alt="" width={36} height={36} /> : initials(store.name)}
            </span>
            <span className="font-bold">{store.name}</span>
          </Link>
          {store.whatsapp && (
            <a
              href={whatsappLink(store.whatsapp, `Bonjour, j'ai une question sur « ${product.name} ».`)}
              target="_blank"
              rel="noopener noreferrer"
              className="ml-auto inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold hover:bg-slate-50"
            >
              <MessageCircle size={16} /> Une question ?
            </a>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-8 lg:py-12">
        <Link href={`/s/${store.slug}`} className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 hover:text-ink">
          <ArrowLeft size={16} /> Tous les produits
        </Link>

        <div className="mt-6 grid gap-10 lg:grid-cols-[1.1fr_1fr]">
          <div className="relative grid aspect-[4/3] place-items-center overflow-hidden rounded-3xl bg-slate-100">
            {product.coverUrl ? (
              <Image src={product.coverUrl} alt={product.name} fill priority sizes="(min-width: 1024px) 55vw, 100vw" className="object-cover" />
            ) : (
              <Store size={56} className="text-slate-300" />
            )}
            {discount && (
              <span className="absolute left-4 top-4 rounded-full bg-flame px-3 py-1 text-sm font-bold text-white">-{discount} %</span>
            )}
          </div>

          <div className="lg:pt-2">
            <p className="text-sm font-semibold" style={{ color: accent(store.color) }}>
              {product.type === "DIGITAL" ? "Produit digital" : "Service"}
            </p>
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">{product.name}</h1>

            {rating !== null && rating._count > 0 && (
              <a href="#avis" className="mt-3 inline-flex items-center gap-2 text-sm text-slate-600 hover:text-ink">
                <Stars rating={rating._avg.rating ?? 0} />
                <span className="font-semibold">{(rating._avg.rating ?? 0).toFixed(1).replace(".", ",")}</span> ({rating._count} avis)
              </a>
            )}

            <div className="mt-5 flex items-baseline gap-3">
              <span className="text-3xl font-extrabold">
                {product.pricingType === "FREE"
                  ? "Gratuit"
                  : product.pricingType === "PAY_WHAT_YOU_WANT"
                    ? product.minPrice
                      ? `Dès ${formatFCFA(product.minPrice)}`
                      : "Prix libre"
                    : formatFCFA(product.price)}
              </span>
              {discount && <span className="text-lg text-slate-400 line-through">{formatFCFA(product.comparePrice!)}</span>}
            </div>
            {product.pricingType === "PAY_WHAT_YOU_WANT" && product.price > 0 && (
              <p className="mt-1 text-sm text-slate-500">Prix suggéré : {formatFCFA(product.price)}</p>
            )}

            {preview ? (
              <p className="mt-6 rounded-2xl bg-slate-100 px-6 py-4 text-center text-sm font-semibold text-slate-500">
                Publiez le produit pour activer le bouton « {product.ctaLabel} ».
              </p>
            ) : (
              <Link
                href={`/s/${store.slug}/${product.slug}/checkout${typeof promo === "string" ? `?promo=${encodeURIComponent(promo)}` : ""}`}
                className="mt-6 block w-full rounded-2xl px-6 py-4 text-center text-base font-bold text-white transition hover:opacity-90"
                style={{ background: store.color, color: textOn(store.color) }}
              >
                {product.ctaLabel}
              </Link>
            )}

            <ul className="mt-6 space-y-3 rounded-2xl bg-slate-50 p-5 text-sm">
              <li className="flex items-center gap-3">
                <Smartphone size={18} className="text-slate-500" /> Paiement par Mobile Money{cardEnabled() && " ou carte bancaire"}
              </li>
              {product.type === "DIGITAL" ? (
                <li className="flex items-center gap-3">
                  <Zap size={18} className="text-slate-500" /> Accès immédiat après le paiement
                </li>
              ) : (
                <li className="flex items-center gap-3">
                  <CalendarCheck size={18} className="text-slate-500" /> Le vendeur vous contacte après la réservation
                </li>
              )}
              {product.type === "DIGITAL" && product._count.files > 0 && (
                <li className="flex items-center gap-3">
                  <Download size={18} className="text-slate-500" /> {product._count.files} fichier{product._count.files > 1 ? "s" : ""} à télécharger
                </li>
              )}
              <li className="flex items-center gap-3">
                <ShieldCheck size={18} className="text-slate-500" /> Paiement sécurisé par SaDo
              </li>
            </ul>
          </div>
        </div>

        {product.description.trim() && (
          <section className="mt-12 max-w-3xl">
            <h2 className="flex items-center gap-2 text-xl font-bold">
              <FileText size={20} className="text-slate-400" /> Description
            </h2>
            <div className="mt-4 whitespace-pre-line text-base leading-relaxed text-slate-700">{product.description}</div>
          </section>
        )}

        {reviews.length > 0 && (
          <section id="avis" className="mt-12 max-w-3xl scroll-mt-6">
            <h2 className="text-xl font-bold">Avis des clients</h2>
            <ul className="mt-4 space-y-4">
              {reviews.map((review) => (
                <li key={review.id} className="rounded-2xl border border-slate-100 p-5">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <Stars rating={review.rating} />
                    <span className="text-sm font-bold">{review.authorName}</span>
                    <span className="text-xs text-slate-500">Achat vérifié · {formatDate(review.createdAt)}</span>
                  </div>
                  {review.comment && <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-700">{review.comment}</p>}
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>

      <footer className="mt-12 border-t border-slate-100 py-8 text-center text-sm text-slate-500">
        Boutique propulsée par{" "}
        <Link href="/" className="font-bold text-brand">
          SaDo
        </Link>
        <LegalLinks buyer />
      </footer>
    </div>
  );
}
