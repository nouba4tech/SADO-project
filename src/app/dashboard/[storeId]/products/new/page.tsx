import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireStore } from "@/lib/auth";
import { commissionNote } from "@/lib/commission";
import { NewProductForm } from "./new-product-form";

export const metadata: Metadata = { title: "Nouveau produit" };

export default async function NewProductPage({ params }: PageProps<"/dashboard/[storeId]/products/new">) {
  const { storeId } = await params;
  await requireStore(storeId);

  return (
    <div className="mx-auto max-w-3xl">
      <Link href={`/dashboard/${storeId}/products`} className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 hover:text-ink">
        <ArrowLeft size={16} /> Produits
      </Link>
      <h1 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-3xl">Nouveau produit</h1>
      <p className="mt-1 text-sm text-slate-500">Deux étapes rapides, puis vous ajoutez l&apos;image, la description et les fichiers.</p>
      <NewProductForm storeId={storeId} note={await commissionNote()} />
    </div>
  );
}
