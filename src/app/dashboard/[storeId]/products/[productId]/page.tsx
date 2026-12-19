import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, PartyPopper } from "lucide-react";
import { StatusBadge, priceLabel } from "@/components/product-ui";
import { SharePanel } from "@/components/share";
import { appUrl } from "@/lib/app-url";
import { requireStore } from "@/lib/auth";
import { commissionNote } from "@/lib/commission";
import { prisma } from "@/lib/prisma";
import { AfterSaleForm } from "./after-sale-form";
import { CoverUploader } from "./cover-uploader";
import { DescriptionForm, DetailsForm, UpsellForm } from "./detail-forms";
import { FilesManager } from "./files-manager";
import { PricingForm } from "./pricing-form";
import { ProductActions } from "./product-actions";

export const metadata: Metadata = { title: "Modifier le produit" };

const TABS = [
  { key: "detail", label: "Détail produit" },
  { key: "prix", label: "Prix" },
  { key: "fichier", label: "Fichier" },
  { key: "description", label: "Description" },
] as const;

export default async function EditProductPage({ params, searchParams }: PageProps<"/dashboard/[storeId]/products/[productId]">) {
  const { storeId, productId } = await params;
  const { store } = await requireStore(storeId);
  const sp = await searchParams;

  const product = await prisma.product.findFirst({
    where: { id: productId, storeId },
    include: { files: { orderBy: { createdAt: "asc" }, select: { id: true, name: true, size: true, mimeType: true } } },
  });
  if (!product) notFound();

  const tabs = TABS.filter((t) => t.key !== "fichier" || product.type === "DIGITAL");
  const tab = tabs.some((t) => t.key === sp.tab) ? (sp.tab as string) : "detail";
  const base = `/dashboard/${storeId}/products/${productId}`;
  const published = product.status === "PUBLISHED";
  const link = `${appUrl()}/s/${store.slug}/${product.slug}`;
  const others = tab === "detail" ? await prisma.product.findMany({ where: { storeId, NOT: { id: productId } }, orderBy: { name: "asc" }, select: { id: true, name: true } }) : [];

  return (
    <div className="mx-auto max-w-4xl">
      <Link href={`/dashboard/${storeId}/products`} className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 hover:text-ink">
        <ArrowLeft size={16} /> Produits
      </Link>

      <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-3">
            <h1 className="truncate text-2xl font-extrabold tracking-tight sm:text-3xl">{product.name}</h1>
            <StatusBadge status={product.status} />
          </div>
          <p className="mt-1 text-sm text-slate-500">
            {product.type === "DIGITAL" ? "Produit digital" : "Service"} · {priceLabel(product)}
          </p>
        </div>
        <ProductActions storeId={storeId} productId={productId} published={published} previewHref={`/s/${store.slug}/${product.slug}`} name={product.name} link={link} />
      </div>

      {published && sp.published === "1" && (
        <section className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 sm:p-6">
          <h2 className="flex items-center gap-2 text-lg font-bold text-emerald-800">
            <PartyPopper size={20} /> Votre produit est en vente !
          </h2>
          <p className="mb-4 mt-1 text-sm text-emerald-800">Voici son lien de vente. Partagez-le : vos clients paient et reçoivent leur achat sans que vous ayez rien à faire.</p>
          <SharePanel url={link} text={product.name} />
        </section>
      )}

      {!published && (
        <Link href={`${base}/assistant?step=4`} className="card mt-6 flex items-center gap-4 px-5 py-4 text-sm hover:border-brand-200">
          <span className="min-w-0 flex-1">
            <span className="block font-bold">Ce produit est en brouillon</span>
            <span className="text-slate-500">Vos clients ne le voient pas encore. Vérifiez ce qu&apos;il manque et publiez-le.</span>
          </span>
          <ArrowRight size={18} className="shrink-0 text-brand" />
        </Link>
      )}

      <nav className="mt-6 flex gap-1 overflow-x-auto border-b border-slate-200">
        {tabs.map((t) => (
          <Link
            key={t.key}
            href={`${base}?tab=${t.key}`}
            className={`-mb-px whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-semibold transition ${
              t.key === tab ? "border-brand text-brand" : "border-transparent text-slate-500 hover:text-ink"
            }`}
          >
            {t.label}
            {t.key === "fichier" && <span className="ml-1.5 rounded-full bg-slate-100 px-1.5 text-xs text-slate-500">{product.files.length}</span>}
          </Link>
        ))}
      </nav>

      <div className="mt-6 space-y-6">
        {tab === "detail" && (
          <>
            <DetailsForm storeId={storeId} product={product} baseUrl={`/s/${store.slug}/`} />
            <section className="card p-6">
              <h2 className="text-lg font-bold">Image de couverture</h2>
              <p className="mb-5 mt-1 text-sm text-slate-500">Elle apparaît sur votre boutique, la page produit et les partages sur les réseaux sociaux.</p>
              <CoverUploader storeId={storeId} productId={productId} coverUrl={product.coverUrl} />
            </section>
            <AfterSaleForm storeId={storeId} product={product} />
            <UpsellForm storeId={storeId} productId={productId} upsellId={product.upsellId} products={others} />
          </>
        )}
        {tab === "prix" && <PricingForm storeId={storeId} productId={productId} pricing={product} note={await commissionNote()} />}
        {tab === "fichier" && (
          <section className="card p-6">
            <h2 className="text-lg font-bold">Fichiers à livrer</h2>
            <p className="mb-5 mt-1 text-sm text-slate-500">
              Après le paiement, le client les télécharge depuis sa page d&apos;accès. Ils ne sont jamais visibles avant l&apos;achat.
            </p>
            <FilesManager storeId={storeId} productId={productId} files={product.files} />
          </section>
        )}
        {tab === "description" && <DescriptionForm storeId={storeId} productId={productId} description={product.description} />}
      </div>
    </div>
  );
}
