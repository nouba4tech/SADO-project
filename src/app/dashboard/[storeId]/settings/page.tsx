import type { Metadata } from "next";
import { FilterTabs, PageHeader } from "@/components/dashboard-ui";
import { SharePanel } from "@/components/share";
import { appUrl } from "@/lib/app-url";
import { requireStoreOwner } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PayoutForm } from "../transactions/forms";
import { AddressForm, GeneralForm, LookForm, PixelsForm } from "./forms";
import { LogoUploader } from "./logo-uploader";

export const metadata: Metadata = { title: "Paramètres" };

const TABS = [
  { key: "general", label: "Généraux" },
  { key: "boutique", label: "Boutique" },
  { key: "adresse", label: "Adresse" },
  { key: "pixels", label: "Pixels" },
  { key: "retrait", label: "Retrait" },
];

export default async function SettingsPage({ params, searchParams }: PageProps<"/dashboard/[storeId]/settings">) {
  const { storeId } = await params;
  const { store } = await requireStoreOwner(storeId);
  const asked = (await searchParams).tab;
  const tab = TABS.some((t) => t.key === asked) ? (asked as string) : "general";
  const base = `/dashboard/${storeId}/settings`;
  const payout = tab === "retrait" ? await prisma.payoutMethod.findUnique({ where: { storeId } }) : null;

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title="Paramètres" description="Tout ce qui concerne votre boutique." back={{ href: `/dashboard/${storeId}/more`, label: "Autres" }} />
      <div className="mt-6">
        <FilterTabs active={tab} tabs={TABS.map((t) => ({ ...t, href: `${base}?tab=${t.key}` }))} />
      </div>
      <div className="mt-6 space-y-6">
        {tab === "general" && (
          <>
            <LogoUploader storeId={store.id} logoUrl={store.logoUrl} name={store.name} color={store.color} />
            <GeneralForm
              storeId={store.id}
              store={{
                name: store.name,
                description: store.description ?? "",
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
          </>
        )}
        {tab === "boutique" && <LookForm storeId={store.id} color={store.color} template={store.template} />}
        {tab === "adresse" && (
          <>
            <section className="card p-6">
              <h2 className="mb-4 text-lg font-bold">Le lien de votre boutique</h2>
              <SharePanel url={`${appUrl()}/s/${store.slug}`} text={`Découvrez ${store.name}`} />
            </section>
            <AddressForm storeId={store.id} slug={store.slug} baseUrl={`${appUrl().replace(/^https?:\/\//, "")}/s/`} />
          </>
        )}
        {tab === "pixels" && (
          <PixelsForm
            storeId={store.id}
            pixels={{ facebookPixel: store.facebookPixel ?? "", googleAnalytics: store.googleAnalytics ?? "", tiktokPixel: store.tiktokPixel ?? "" }}
          />
        )}
        {tab === "retrait" && (
          <section className="card p-6">
            <h2 className="text-lg font-bold">Compte de retrait</h2>
            <p className="mb-5 mt-1 text-sm text-slate-500">Le numéro Mobile Money qui reçoit vos gains. Pour votre sécurité, votre mot de passe peut être redemandé.</p>
            <div className="max-w-md">
              <PayoutForm storeId={storeId} provider={payout?.provider} phone={payout?.phone} />
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
