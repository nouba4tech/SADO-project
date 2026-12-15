import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CheckCircle2, Circle, PartyPopper } from "lucide-react";
import { StatusBadge, priceLabel } from "@/components/product-ui";
import { requireStore } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { AfterSaleForm } from "./after-sale-form";
import { CoverUploader } from "./cover-uploader";
import { FilesManager } from "./files-manager";
import { commissionNote } from "@/lib/commission";
import { GeneralForm } from "./general-form";
import { ProductActions } from "./product-actions";

export const metadata: Metadata = { title: "Modifier le produit" };

const TABS = [
  { key: "general", label: "Informations & prix" },
  { key: "media", label: "Image" },
  { key: "files", label: "Fichiers" },
  { key: "after-sale", label: "Après la vente" },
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

  const tabs = TABS.filter((t) => t.key !== "files" || product.type === "DIGITAL");
  const tab = tabs.some((t) => t.key === sp.tab) ? (sp.tab as string) : "general";
  const base = `/dashboard/${storeId}/products/${productId}`;
  const published = product.status === "PUBLISHED";

  // Ce qu'il reste à faire avant de publier.
  const checklist = [
    { done: product.description.trim().length >= 30, label: "Une description", tab: "general" },
    { done: Boolean(product.coverUrl), label: "Une image de couverture", tab: "media" },
    ...(product.type === "DIGITAL"
      ? [{ done: product.files.length > 0 || product.afterSaleAction === "REDIRECT", label: "Un fichier à livrer (ou un lien d'accès)", tab: "files" }]
      : []),
  ];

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
        <ProductActions storeId={storeId} productId={productId} published={published} previewHref={`/s/${store.slug}/${product.slug}`} />
      </div>

      {sp.created === "1" && (
        <div className="mt-6 flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <PartyPopper size={18} className="mt-0.5 shrink-0" />
          <p>
            <strong>Produit créé en brouillon.</strong> Ajoutez une image, une description
            {product.type === "DIGITAL" ? " et le fichier à livrer" : ""}, puis cliquez sur « Publier ».
          </p>
        </div>
      )}

      {!published && (
        <div className="card mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 px-5 py-4 text-sm">
          <span className="font-bold">Avant de publier :</span>
          {checklist.map((item) => (
            <Link key={item.label} href={`${base}?tab=${item.tab}`} className="inline-flex items-center gap-1.5 hover:underline">
              {item.done ? <CheckCircle2 size={16} className="text-emerald-600" /> : <Circle size={16} className="text-slate-300" />}
              <span className={item.done ? "text-slate-500" : "font-semibold"}>{item.label}</span>
            </Link>
          ))}
        </div>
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
            {t.key === "files" && <span className="ml-1.5 rounded-full bg-slate-100 px-1.5 text-xs text-slate-500">{product.files.length}</span>}
          </Link>
        ))}
      </nav>

      <div className="mt-6">
        {tab === "general" && <GeneralForm storeId={storeId} storeSlug={store.slug} product={product} note={await commissionNote()} />}

        {tab === "media" && (
          <section className="card p-6">
            <h2 className="text-lg font-bold">Image de couverture</h2>
            <p className="mb-5 mt-1 text-sm text-slate-500">Elle apparaît sur votre boutique, la page produit et les partages sur les réseaux sociaux.</p>
            <CoverUploader storeId={storeId} productId={productId} coverUrl={product.coverUrl} />
          </section>
        )}

        {tab === "files" && product.type === "DIGITAL" && (
          <section className="card p-6">
            <h2 className="text-lg font-bold">Fichiers à livrer</h2>
            <p className="mb-5 mt-1 text-sm text-slate-500">
              Après le paiement, le client les télécharge depuis sa page d&apos;accès. Ils ne sont jamais visibles avant l&apos;achat.
            </p>
            <FilesManager storeId={storeId} productId={productId} files={product.files} />
          </section>
        )}

        {tab === "after-sale" && <AfterSaleForm storeId={storeId} product={product} />}
      </div>
    </div>
  );
}
