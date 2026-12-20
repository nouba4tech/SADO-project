import type { Metadata } from "next";
import { headers } from "next/headers";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, FlaskConical, Store } from "lucide-react";
import { Pixel } from "@/components/pixel";
import { priceLabel } from "@/components/product-ui";
import { formatFCFA, initials } from "@/lib/format";
import { countryOptions, isCountry } from "@/lib/countries";
import { getRates } from "@/lib/fx";
import { cardEnabled, paymentsAreLive } from "@/lib/payments";
import { countryFrom } from "@/lib/visits";
import { prisma } from "@/lib/prisma";
import { hasPixel, textOn } from "@/lib/storefront";
import { movedOrNotFound } from "@/lib/store-moved";
import { CheckoutForm } from "./checkout-form";

export const metadata: Metadata = { title: "Commande", robots: { index: false } };

export default async function CheckoutPage({ params, searchParams }: PageProps<"/s/[slug]/[productSlug]/checkout">) {
  const { slug, productSlug } = await params;
  const sp = await searchParams;
  const product = await prisma.product.findFirst({
    where: { slug: productSlug, status: "PUBLISHED", store: { slug, suspendedAt: null } },
    include: { store: { select: { name: true, slug: true, color: true, logoUrl: true, facebookPixel: true, googleAnalytics: true, tiktokPixel: true } } },
  });
  if (!product) return movedOrNotFound(slug, `/${productSlug}/checkout`);
  const { store } = product;
  const detected = countryFrom(await headers()) ?? "";

  return (
    <div className="min-h-screen bg-canvas">
      {hasPixel(store) && <Pixel storeId={product.storeId} event="InitiateCheckout" productId={product.id} value={product.price} />}
      <header className="border-b border-slate-100 bg-white">
        <div className="mx-auto flex h-16 max-w-5xl items-center gap-3 px-6">
          <Link href={`/s/${store.slug}`} className="flex items-center gap-3">
            <span className="grid h-9 w-9 place-items-center overflow-hidden rounded-xl text-sm font-bold text-white" style={{ background: store.color, color: textOn(store.color) }}>
              {store.logoUrl ? <Image src={store.logoUrl} alt="" width={36} height={36} /> : initials(store.name)}
            </span>
            <span className="font-bold">{store.name}</span>
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-8">
        <Link href={`/s/${store.slug}/${product.slug}`} className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 hover:text-ink">
          <ArrowLeft size={16} /> Retour au produit
        </Link>

        <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_360px]">
          <div className="card order-2 p-6 sm:p-8 lg:order-1">
            <h1 className="text-2xl font-extrabold tracking-tight">Finaliser la commande</h1>
            {!paymentsAreLive() && (
              <div className="mt-3 flex items-start gap-2 rounded-xl bg-sun-50 px-3 py-2.5 text-xs font-medium text-amber-800">
                <FlaskConical size={14} className="mt-0.5 shrink-0" />
                SaDo est en phase de test : aucun argent réel n&apos;est débité.
              </div>
            )}
            <div className="h-6" />
            <CheckoutForm
              productId={product.id}
              pricingType={product.pricingType}
              price={product.price}
              minPrice={product.minPrice}
              ctaLabel={product.ctaLabel}
              color={store.color}
              countries={countryOptions()}
              defaultCountry={isCountry(detected) ? detected : "TD"}
              rates={await getRates()}
              card={cardEnabled()}
              promo={typeof sp.promo === "string" ? sp.promo.slice(0, 40) : undefined}
              source={typeof sp.src === "string" ? sp.src : undefined}
            />
          </div>

          <aside className="order-1 lg:order-2">
            <div className="card overflow-hidden lg:sticky lg:top-6">
              <div className="relative grid aspect-[4/3] place-items-center bg-slate-100">
                {product.coverUrl ? (
                  <Image src={product.coverUrl} alt="" fill sizes="360px" className="object-cover" />
                ) : (
                  <Store size={40} className="text-slate-300" />
                )}
              </div>
              <div className="p-5">
                <p className="text-xs font-semibold text-slate-500">{product.type === "DIGITAL" ? "Produit digital" : "Service"}</p>
                <p className="mt-1 font-bold">{product.name}</p>
                <p className="mt-2 flex items-baseline gap-2">
                  <span className="text-lg font-extrabold">{priceLabel(product)}</span>
                  {product.pricingType === "FIXED" && product.comparePrice && product.comparePrice > product.price && (
                    <span className="text-sm text-slate-400 line-through">{formatFCFA(product.comparePrice)}</span>
                  )}
                </p>
              </div>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
