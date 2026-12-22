import type { Metadata } from "next";
import Link from "next/link";
import { Badge, FilterTabs, PageHeader } from "@/components/dashboard-ui";
import { SharePanel } from "@/components/share";
import { appUrl } from "@/lib/app-url";
import { requireStoreOwner } from "@/lib/auth";
import { payoutCountries } from "@/lib/countries";
import { emailConfigured } from "@/lib/email";
import { gestureFor } from "@/lib/kyc";
import { prisma } from "@/lib/prisma";
import { TwoFactorPanel } from "../../account/security-forms";
import { PayoutForm } from "../transactions/forms";
import { AddressForm, GeneralForm, LookForm, PixelsForm } from "./forms";
import { KycForm } from "./kyc-form";
import { KycWaiting } from "./kyc-waiting";
import { LogoUploader } from "./logo-uploader";

export const metadata: Metadata = { title: "Paramètres" };

const TABS = [
  { key: "general", label: "Généraux" },
  { key: "boutique", label: "Boutique" },
  { key: "adresse", label: "Adresse" },
  { key: "pixels", label: "Pixels" },
  { key: "retrait", label: "Retrait" },
  { key: "securite", label: "Sécurité" },
];

export default async function SettingsPage({ params, searchParams }: PageProps<"/dashboard/[storeId]/settings">) {
  const { storeId } = await params;
  const { user, store } = await requireStoreOwner(storeId);
  const asked = (await searchParams).tab;
  const tab = TABS.some((t) => t.key === asked) ? (asked as string) : "general";
  const base = `/dashboard/${storeId}/settings`;
  const payout = tab === "retrait" ? await prisma.payoutMethod.findUnique({ where: { storeId } }) : null;
  const kyc = tab === "retrait" ? await prisma.kyc.findUnique({ where: { userId: user.id }, select: { status: true, reason: true, attempts: true, faceCheckedAt: true } }) : null;
  const security = tab === "securite" ? await prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { recoveryCodes: true } }) : null;

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title="Paramètres" back={{ href: `/dashboard/${storeId}/more`, label: "Autres" }} />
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
              <h2 className="mb-4 text-lg font-bold">Votre lien</h2>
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
        {tab === "securite" && security && (
          <>
            <section className="card flex flex-wrap items-center justify-between gap-3 p-6">
              <div>
                <h2 className="text-lg font-bold">Code à chaque connexion</h2>
                <p className="mt-1 text-sm text-slate-500">Envoyé à {user.email}.</p>
              </div>
              <Badge tone={emailConfigured() ? "green" : "gray"}>{emailConfigured() ? "Activé automatiquement" : "E-mails non configurés"}</Badge>
            </section>
            <section className="card p-6">
              <h2 className="mb-4 text-lg font-bold">Double authentification (2FA)</h2>
              <TwoFactorPanel method={user.twoFactor} remaining={security.recoveryCodes.length} emailAvailable={emailConfigured()} />
            </section>
            <Link href="/dashboard/account" className="inline-block text-sm font-bold text-brand hover:underline">
              Mot de passe, e-mail et appareils connectés
            </Link>
          </>
        )}
        {tab === "retrait" && (
          <section className="card p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-bold">Vérification d&apos;identité</h2>
              {kyc && <Badge tone={kyc.status === "APPROVED" ? "green" : kyc.status === "PENDING" ? "amber" : "red"}>{kyc.status === "APPROVED" ? "Vérifiée" : kyc.status === "PENDING" ? "En cours d'examen" : "Refusée"}</Badge>}
            </div>
            {kyc?.status === "APPROVED" ? (
              <p className="mt-2 text-sm text-slate-500">Vous pouvez retirer vos gains.</p>
            ) : kyc?.status === "PENDING" ? (
              kyc.faceCheckedAt ? (
                <p className="mt-2 text-sm text-slate-500">L&apos;équipe SaDo vérifie votre dossier. Vous recevrez un e-mail dès que c&apos;est fait.</p>
              ) : (
                <KycWaiting />
              )
            ) : (
              <div className="mt-2 space-y-5">
                <p className="text-sm text-slate-500">{kyc ? <strong className="text-flame">Motif : {kyc.reason}</strong> : "Obligatoire avant votre premier retrait."}</p>
                <KycForm key={kyc?.attempts ?? 0} gesture={gestureFor(user.id, (kyc?.attempts ?? 0) + 1)} />
              </div>
            )}
          </section>
        )}
        {tab === "retrait" && (
          <section className="card p-6">
            <h2 className="text-lg font-bold">Compte de retrait</h2>
            <p className="mb-5 mt-1 text-sm text-slate-500">Le numéro Mobile Money qui reçoit vos gains.</p>
            <div className="max-w-md">
              <PayoutForm storeId={storeId} countries={payoutCountries()} country={payout?.country} provider={payout?.provider} phone={payout?.phone} />
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
