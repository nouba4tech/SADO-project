import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ChevronRight, MessageCircle, PackageOpen, Store } from "lucide-react";
import { LegalLinks } from "@/components/legal-links";
import { Pixel } from "@/components/pixel";
import { TrackVisit } from "@/components/track-visit";
import { priceLabel } from "@/components/product-ui";
import { formatFCFA, initials } from "@/lib/format";
import { safeHttpUrl, whatsappLink } from "@/lib/links";
import { prisma } from "@/lib/prisma";
import { accent, hasPixel, textOn } from "@/lib/storefront";
import { movedOrNotFound } from "@/lib/store-moved";

// Vitrine publique d'une boutique.

async function getStore(slug: string) {
  return prisma.store.findUnique({
    where: { slug, suspendedAt: null },
    include: {
      products: {
        where: { status: "PUBLISHED" },
        orderBy: { createdAt: "desc" },
        select: { id: true, name: true, slug: true, price: true, comparePrice: true, minPrice: true, pricingType: true, coverUrl: true },
      },
    },
  });
}

export async function generateMetadata({ params }: PageProps<"/s/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const store = await prisma.store.findUnique({ where: { slug, suspendedAt: null }, select: { name: true, description: true } });
  return store ? { title: store.name, description: store.description ?? undefined } : {};
}

export default async function StorefrontPage({ params }: PageProps<"/s/[slug]">) {
  const { slug } = await params;
  const store = await getStore(slug);
  if (!store) return movedOrNotFound(slug);

  const contacts = [
    { label: "Facebook", href: safeHttpUrl(store.facebook) },
    { label: "Instagram", href: safeHttpUrl(store.instagram) },
    { label: "TikTok", href: safeHttpUrl(store.tiktok) },
    { label: "LinkedIn", href: safeHttpUrl(store.linkedin) },
    { label: store.contactEmail, href: store.contactEmail && `mailto:${store.contactEmail}` },
    { label: store.contactPhone, href: store.contactPhone && `tel:${store.contactPhone.replace(/[^0-9+]/g, "")}` },
  ].filter((c) => c.href);

  return (
    <div className="min-h-screen bg-white" style={{ ["--store" as string]: store.color }}>
      <TrackVisit storeId={store.id} />
      {hasPixel(store) && <Pixel storeId={store.id} event="PageView" />}
      <header className={store.template === "liens" ? "hidden" : "border-b border-slate-100"}>
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-6">
          <span className="grid h-9 w-9 place-items-center rounded-xl text-sm font-bold text-white" style={{ background: store.color, color: textOn(store.color) }}>
            {store.logoUrl ? <Image src={store.logoUrl} alt="" width={36} height={36} className="rounded-xl" /> : initials(store.name)}
          </span>
          <span className="font-bold">{store.name}</span>
          {store.whatsapp && (
            <a
              href={whatsappLink(store.whatsapp)}
              target="_blank"
              rel="noopener noreferrer"
              className="ml-auto inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold hover:bg-slate-50"
            >
              <MessageCircle size={16} /> Contacter
            </a>
          )}
        </div>
      </header>

      {store.template === "vitrine" && (
        <section className="px-6 py-14 text-center sm:py-20" style={{ background: store.color, color: textOn(store.color) }}>
          <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl">{store.name}</h1>
          {store.description && <p className="mx-auto mt-4 max-w-2xl whitespace-pre-line text-lg leading-relaxed opacity-90">{store.description}</p>}
        </section>
      )}

      <main className={store.template === "liens" ? "mx-auto max-w-lg px-5 py-12" : "mx-auto max-w-6xl px-6 py-12"}>
        {store.template === "liens" && (
          <section className="text-center">
            <span className="relative mx-auto grid h-24 w-24 place-items-center overflow-hidden rounded-full text-2xl font-extrabold text-white" style={{ background: store.color, color: textOn(store.color) }}>
              {store.logoUrl ? <Image src={store.logoUrl} alt="" fill sizes="96px" className="object-cover" /> : initials(store.name)}
            </span>
            <h1 className="mt-4 text-2xl font-extrabold tracking-tight">{store.name}</h1>
            {store.description && <p className="mt-2 whitespace-pre-line leading-relaxed text-slate-600">{store.description}</p>}
            {store.whatsapp && (
              <a href={whatsappLink(store.whatsapp)} target="_blank" rel="noopener noreferrer" className="btn-outline mt-4">
                <MessageCircle size={16} /> Contacter
              </a>
            )}
          </section>
        )}
        {store.template !== "liens" && store.template !== "vitrine" && (
          <section className="max-w-2xl">
            <h1 className="text-4xl font-extrabold tracking-tight">{store.name}</h1>
            {store.description && <p className="mt-4 whitespace-pre-line text-lg leading-relaxed text-slate-600">{store.description}</p>}
          </section>
        )}

        {store.products.length === 0 ? (
          <div className="mt-12 flex flex-col items-center rounded-3xl border border-dashed border-slate-200 px-6 py-16 text-center">
            <PackageOpen size={36} className="text-slate-300" />
            <p className="mt-4 font-semibold">Aucun produit pour le moment</p>
            <p className="mt-1 text-sm text-slate-500">Revenez bientôt : cette boutique prépare ses premiers produits.</p>
          </div>
        ) : store.template === "liens" ? (
          <ul className="mt-8 space-y-3">
            {store.products.map((product) => (
              <li key={product.id}>
                <Link href={`/s/${store.slug}/${product.slug}`} className="flex items-center gap-4 rounded-2xl border border-slate-200 p-3 shadow-sm transition hover:border-slate-300 hover:shadow-md">
                  <span className="relative grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-xl bg-slate-100">
                    {product.coverUrl ? <Image src={product.coverUrl} alt="" fill sizes="64px" className="object-cover" /> : <Store size={22} className="text-slate-300" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-bold">{product.name}</span>
                    <span className="text-sm font-extrabold" style={{ color: accent(store.color) }}>
                      {priceLabel(product)}
                    </span>
                  </span>
                  <ChevronRight size={18} className="shrink-0 text-slate-400" />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <div className={store.template === "vitrine" ? "grid gap-6 sm:grid-cols-2 lg:grid-cols-3" : "mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3"}>
            {store.products.map((product) => (
              <Link
                key={product.id}
                href={`/s/${store.slug}/${product.slug}`}
                className="group overflow-hidden rounded-3xl border border-slate-100 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
              >
                <div className="relative grid aspect-[4/3] place-items-center bg-slate-100">
                  {product.coverUrl ? (
                    <Image src={product.coverUrl} alt="" fill className="object-cover transition group-hover:scale-[1.02]" sizes="(min-width: 1024px) 33vw, 100vw" />
                  ) : (
                    <Store size={40} className="text-slate-300" />
                  )}
                </div>
                <div className="p-5">
                  <h2 className="font-bold">{product.name}</h2>
                  <p className="mt-2 flex items-baseline gap-2">
                    <span className="text-lg font-extrabold" style={{ color: accent(store.color) }}>
                      {priceLabel(product)}
                    </span>
                    {product.pricingType === "FIXED" && product.comparePrice && product.comparePrice > product.price && (
                      <span className="text-sm text-slate-400 line-through">{formatFCFA(product.comparePrice)}</span>
                    )}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </main>

      <footer className="border-t border-slate-100 py-8 text-center text-sm text-slate-500">
        {contacts.length > 0 && (
          <p className="mb-4 flex flex-wrap justify-center gap-x-5 gap-y-2 px-6">
            {contacts.map((c) => (
              <a key={c.label} href={c.href!} target={c.href!.startsWith("http") ? "_blank" : undefined} rel="noopener noreferrer" className="font-semibold text-slate-600 hover:text-ink">
                {c.label}
              </a>
            ))}
          </p>
        )}
        Boutique propulsée par{" "}
        <Link href="/" className="font-bold text-brand">
          SADO
        </Link>
        <LegalLinks buyer />
      </footer>
    </div>
  );
}
