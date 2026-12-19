import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CheckCircle2, CircleAlert, ExternalLink, ImageIcon } from "lucide-react";
import { priceLabel } from "@/components/product-ui";
import { requireStore } from "@/lib/auth";
import { commissionNote } from "@/lib/commission";
import { formatFCFA } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { IdentityForm } from "../../identity-form";
import { AssistantHeader } from "../../stepper";
import { AfterSaleForm } from "../after-sale-form";
import { FilesManager } from "../files-manager";
import { PricingForm } from "../pricing-form";
import { PublishForm } from "../publish-form";

export const metadata: Metadata = { title: "Nouveau produit" };

// Suite de l'assistant de création : prix, livraison, publication.
export default async function ProductAssistantPage({ params, searchParams }: PageProps<"/dashboard/[storeId]/products/[productId]/assistant">) {
  const { storeId, productId } = await params;
  const { store } = await requireStore(storeId);
  const asked = Number((await searchParams).step);
  const step = asked >= 1 && asked <= 4 ? Math.floor(asked) : 2;

  const product = await prisma.product.findFirst({
    where: { id: productId, storeId },
    include: { files: { orderBy: { createdAt: "asc" }, select: { id: true, name: true, size: true, mimeType: true } } },
  });
  if (!product) notFound();
  const base = `/dashboard/${storeId}/products/${productId}`;
  // Publié depuis l'étape 4 : retour à la fiche, avec le lien de vente.
  if (product.status === "PUBLISHED") redirect(`${base}?published=1`);

  const hasDelivery = product.type === "SERVICE" || product.files.length > 0 || product.afterSaleAction === "REDIRECT";
  const hasPrice = product.pricingType !== "FIXED" || product.price >= 100;
  const described = product.description.trim().length >= 30;
  const files = product.files.length;
  const delivery = !hasDelivery
    ? "Rien à livrer : ajoutez un fichier ou un lien d'accès"
    : product.afterSaleAction === "REDIRECT"
      ? "Livraison par un lien d'accès"
      : product.type === "SERVICE"
        ? "Message au client après le paiement"
        : `${files} fichier${files > 1 ? "s" : ""} à livrer`;
  const checks = [
    { ok: hasPrice, required: true, label: hasPrice ? `Prix : ${priceLabel(product)}` : "Aucun prix indiqué", step: 2 },
    { ok: hasDelivery, required: true, label: delivery, step: 3 },
    { ok: Boolean(product.coverUrl), required: false, label: product.coverUrl ? "Image de couverture" : "Pas d'image : un produit illustré inspire plus confiance", step: 1 },
    { ok: described, required: false, label: described ? "Description" : "Description absente ou très courte", step: 1 },
  ];

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <AssistantHeader storeId={storeId} productId={productId} step={step} />

      {step === 1 && <IdentityForm storeId={storeId} draft={product} />}

      {step === 2 && <PricingForm storeId={storeId} productId={productId} pricing={product} note={await commissionNote()} back={`${base}/assistant?step=1`} />}

      {step === 3 && (
        <>
          {product.type === "DIGITAL" && (
            <section className="card p-6">
              <h2 className="text-lg font-bold">Fichiers à livrer</h2>
              <p className="mb-5 mt-1 text-sm text-slate-500">
                Le client les télécharge juste après le paiement. Votre contenu est déjà en ligne ailleurs ? Choisissez plus bas « Rediriger vers un lien ».
              </p>
              <FilesManager storeId={storeId} productId={productId} files={product.files} />
            </section>
          )}
          <AfterSaleForm storeId={storeId} product={product} back={`${base}/assistant?step=2`} />
        </>
      )}

      {step === 4 && (
        <section className="card p-6">
          <h2 className="text-lg font-bold">Tout est prêt ?</h2>
          <div className="my-5 flex flex-wrap items-center gap-4 rounded-2xl border border-slate-200 p-4">
            <span className="relative grid h-20 w-28 shrink-0 place-items-center overflow-hidden rounded-xl bg-slate-100">
              {product.coverUrl ? <Image src={product.coverUrl} alt="" fill sizes="112px" className="object-cover" /> : <ImageIcon size={22} className="text-slate-300" />}
            </span>
            <span className="min-w-0 flex-1 basis-40">
              <span className="block font-bold">{product.name}</span>
              <span className="text-sm">
                {priceLabel(product)}
                {product.comparePrice && <s className="ml-2 text-slate-400">{formatFCFA(product.comparePrice)}</s>}
              </span>
            </span>
            <a href={`/s/${store.slug}/${product.slug}`} target="_blank" className="btn-outline">
              Aperçu <ExternalLink size={15} />
            </a>
          </div>
          <ul className="mb-6 space-y-2.5 text-sm">
            {checks.map((c) => (
              <li key={c.label} className="flex items-start gap-2.5">
                {c.ok ? <CheckCircle2 size={18} className="shrink-0 text-emerald-600" /> : <CircleAlert size={18} className={`shrink-0 ${c.required ? "text-flame" : "text-amber-500"}`} />}
                <span className={c.ok ? "" : "font-semibold"}>{c.label}</span>
                {!c.ok && (
                  <Link href={`${base}/assistant?step=${c.step}`} className="shrink-0 font-bold text-brand hover:underline">
                    Compléter
                  </Link>
                )}
              </li>
            ))}
          </ul>
          <PublishForm storeId={storeId} productId={productId} ready={hasPrice && hasDelivery} />
        </section>
      )}
    </div>
  );
}
