import type { Metadata } from "next";
import { requireStoreOwner } from "@/lib/auth";
import { LogoUploader } from "./logo-uploader";
import { SettingsForm } from "./settings-form";

export const metadata: Metadata = { title: "Paramètres" };

export default async function SettingsPage({ params }: PageProps<"/dashboard/[storeId]/settings">) {
  const { storeId } = await params;
  const { store } = await requireStoreOwner(storeId);

  return (
    <div>
      <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Paramètres</h1>
      <p className="mt-1 text-slate-500">Informations, apparence et contacts de votre boutique.</p>
      <LogoUploader storeId={store.id} logoUrl={store.logoUrl} name={store.name} color={store.color} />
      <SettingsForm
        store={{
          id: store.id,
          name: store.name,
          slug: store.slug,
          description: store.description ?? "",
          color: store.color,
          contactEmail: store.contactEmail ?? "",
          contactPhone: store.contactPhone ?? "",
          whatsapp: store.whatsapp ?? "",
          facebook: store.facebook ?? "",
          instagram: store.instagram ?? "",
          tiktok: store.tiktok ?? "",
          linkedin: store.linkedin ?? "",
          showReviews: store.showReviews,
          recoveryEmails: store.recoveryEmails,
        }}
      />
    </div>
  );
}
