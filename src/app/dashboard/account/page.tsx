import type { Metadata } from "next";
import { Logo } from "@/components/logo";
import { ActionButton } from "@/components/action-button";
import { PageHeader } from "@/components/dashboard-ui";
import { getSession, requireUser } from "@/lib/auth";
import { emailConfigured } from "@/lib/email";
import { formatDateTime } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { eventLabel } from "@/lib/security-events";
import { ChangePasswordForm, NameForm } from "../../(auth)/password-forms";
import { closeOtherSessions, closeSession } from "./actions";
import { DeleteAccountForm, EmailChangeForm, TwoFactorPanel } from "./security-forms";

export const metadata: Metadata = { title: "Mon compte" };

export default async function AccountPage({ searchParams }: PageProps<"/dashboard/account">) {
  const user = await requireUser();
  const current = (await getSession())!;
  const { required } = await searchParams;
  const [sessions, events, { recoveryCodes }] = await Promise.all([
    prisma.session.findMany({ where: { userId: user.id, expiresAt: { gt: new Date() } }, orderBy: { lastSeenAt: "desc" }, take: 20, select: { id: true, device: true, ip: true, lastSeenAt: true } }),
    prisma.securityEvent.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 10 }),
    prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { recoveryCodes: true } }),
  ]);
  return (
    <main className="min-h-screen bg-canvas">
      <header className="mx-auto flex h-20 max-w-xl items-center px-6">
        <Logo href="/dashboard" />
      </header>
      <div className="mx-auto max-w-xl space-y-6 px-6 pb-16">
        <PageHeader title="Mon compte" description={user.email} back={{ href: "/dashboard", label: "Tableau de bord" }} />
        {required === "2fa" && !user.twoFactor && (
          <p role="alert" className="rounded-xl bg-sun-50 px-4 py-3 text-sm font-medium text-amber-800">
            L&apos;administration de SADO exige la double authentification. Activez-la ci-dessous pour continuer.
          </p>
        )}
        <section className="card p-6">
          <h2 className="mb-4 text-lg font-bold">Double authentification</h2>
          <TwoFactorPanel method={user.twoFactor} remaining={recoveryCodes.length} emailAvailable={emailConfigured()} />
        </section>
        <section className="card p-6">
          <h2 className="mb-4 text-lg font-bold">Profil</h2>
          <NameForm name={user.name} />
        </section>
        {emailConfigured() && (
          <section className="card p-6">
            <h2 className="mb-4 text-lg font-bold">Adresse e-mail</h2>
            <EmailChangeForm />
          </section>
        )}
        <section className="card p-6">
          <h2 className="mb-4 text-lg font-bold">Mot de passe</h2>
          <ChangePasswordForm />
        </section>
        <section className="card p-6">
          <h2 className="text-lg font-bold">Appareils connectés</h2>
          <ul className="mt-3 divide-y divide-slate-100 text-sm">
            {sessions.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-4 py-3">
                <span>
                  <span className="block font-semibold">{s.device}</span>
                  <span className="block text-xs text-slate-500">{s.ip} · vu le {formatDateTime(s.lastSeenAt)}</span>
                </span>
                {s.id === current.id ? (
                  <span className="shrink-0 text-xs font-bold text-emerald-700">Cet appareil</span>
                ) : (
                  <ActionButton action={closeSession.bind(null, s.id)} className="text-sm font-bold text-flame hover:underline">Déconnecter</ActionButton>
                )}
              </li>
            ))}
          </ul>
          {sessions.length > 1 && <ActionButton action={closeOtherSessions} className="btn-outline mt-3">Déconnecter tous les autres</ActionButton>}
        </section>
        <section className="card p-6">
          <h2 className="text-lg font-bold">Activité récente</h2>
          <ul className="mt-3 divide-y divide-slate-100 text-sm">
            {events.map((e) => (
              <li key={e.id} className="py-2.5">
                <span className="block font-semibold">{eventLabel(e.type)}</span>
                <span className="block text-xs text-slate-500">{formatDateTime(e.createdAt)} · {e.device}{e.detail ? ` · ${e.detail}` : ""}</span>
              </li>
            ))}
            {events.length === 0 && <li className="py-2.5 text-slate-500">Rien pour le moment.</li>}
          </ul>
        </section>
        <section className="card p-6">
          <h2 className="text-lg font-bold">Mes données</h2>
          <p className="mb-4 mt-1 text-sm text-slate-600">Téléchargez une copie des informations liées à votre compte.</p>
          {/* Téléchargement d'un fichier : pas une navigation interne. */}
          <a href="/dashboard/account/export" className="btn-outline" download>Télécharger mes données</a>
          <h3 className="mb-1 mt-8 font-bold text-flame">Supprimer mon compte</h3>
          <p className="mb-4 text-sm text-slate-600">
            Définitif. Vos boutiques ferment et vos coordonnées sont effacées. Vos clients gardent l&apos;accès à leurs achats.
          </p>
          <DeleteAccountForm />
        </section>
      </div>
    </main>
  );
}
