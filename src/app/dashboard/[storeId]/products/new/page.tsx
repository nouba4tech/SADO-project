import type { Metadata } from "next";
import { requireStore } from "@/lib/auth";
import { IdentityForm } from "../identity-form";
import { AssistantHeader } from "../stepper";

export const metadata: Metadata = { title: "Nouveau produit" };

export default async function NewProductPage({ params }: PageProps<"/dashboard/[storeId]/products/new">) {
  const { storeId } = await params;
  await requireStore(storeId);
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <AssistantHeader storeId={storeId} step={1} />
      <IdentityForm storeId={storeId} />
    </div>
  );
}
