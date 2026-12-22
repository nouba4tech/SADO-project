import type { Metadata } from "next";
import { ActionButton } from "@/components/action-button";
import { PageHeader } from "@/components/dashboard-ui";
import { requireAdmin } from "@/lib/auth";
import { getCommissionPercent } from "@/lib/commission";
import { emailConfigured } from "@/lib/email";
import { formatDateTime, formatFCFA } from "@/lib/format";
import { autoKycEnabled } from "@/lib/kyc-review";
import { getLegalInfo } from "@/lib/legal";
import { merchantGain, merchantLabel } from "@/lib/merchant";
import { paymentMode } from "@/lib/payments";
import { prisma } from "@/lib/prisma";
import { eventLabel } from "@/lib/security-events";
import { toggleAutoKyc } from "../actions";
import { CommissionForm, LegalForm } from "../forms";

export const metadata: Metadata = { title: "Réglages · Administration" };

export default async function AdminSettingsPage() {
  await requireAdmin();
  const mode = paymentMode();
  const [percent, legal, gain, payouts, journal, autoKyc] = await Promise.all([
    getCommissionPercent(),
    getLegalInfo(),
    merchantGain(),
    prisma.merchantPayout.findMany({ orderBy: { createdAt: "desc" }, take: 5 }),
    prisma.securityEvent.findMany({ where: { type: { startsWith: "ADMIN_" } }, orderBy: { createdAt: "desc" }, take: 15, include: { user: { select: { name: true } } } }),
    autoKycEnabled(),
  ]);
  const merchant = merchantLabel();
  const services = [
    { label: "Paiements réels (Monerails)", ok: mode === "live", off: mode === "sandbox" ? "bac à sable" : "simulation" },
    { label: "Cartes bancaires (Moneroo)", ok: mode === "live" && Boolean(process.env.MONEROO_SECRET_KEY), off: mode === "simulation" ? "simulation" : "clé manquante" },
    { label: "E-mails et code à chaque connexion", ok: emailConfigured(), off: "non configurés" },
    { label: "Stockage de fichiers (Blob)", ok: Boolean(process.env.BLOB_READ_WRITE_TOKEN), off: "non configuré" },
    { label: "Relances automatiques", ok: Boolean(process.env.CRON_SECRET), off: "CRON_SECRET manquant" },
  ];

  return (
    <div>
      <PageHeader title="Réglages" description="Commission, services, compte marchand et informations légales." />
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="card p-6">
          <h2 className="mb-4 text-lg font-bold">Commission</h2>
          <CommissionForm percent={percent} />
        </section>
        <section className="card p-6">
          <h2 className="text-lg font-bold">Services</h2>
          <ul className="mt-3 divide-y divide-slate-100 text-sm">
            {services.map((s) => (
              <li key={s.label} className="flex justify-between gap-4 py-2.5">
                <span>{s.label}</span>
                <span className={`font-semibold ${s.ok ? "text-emerald-700" : "text-amber-700"}`}>{s.ok ? "Actif" : s.off}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
      <section className="card mt-6 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold">Vérification des identités</h2>
          <span className={`text-sm font-semibold ${autoKyc ? "text-emerald-700" : "text-amber-700"}`}>{autoKyc ? "Validation automatique active" : "Validation manuelle"}</span>
        </div>
        <p className="mt-1 text-sm text-slate-600">
          Chaque dossier passe par la reconnaissance faciale. {autoKyc ? "Ressemblance nette : identité validée. Photo floue, sombre, visage différent ou pièce déjà utilisée : dossier refusé avec le motif, le vendeur recommence. Vous n'intervenez qu'au 3e essai sans succès ou si l'analyse échoue, et recevez un résumé chaque jour." : "Le résultat de l'analyse vous est montré, mais vous validez ou refusez chaque dossier vous-même."}
        </p>
        <ActionButton action={toggleAutoKyc.bind(null, !autoKyc)} className="btn-outline mt-4">
          {autoKyc ? "Passer en validation manuelle" : "Activer la validation automatique"}
        </ActionButton>
      </section>
      <section className="card mt-6 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold">Compte marchand</h2>
          <span className={`text-sm font-semibold ${merchant ? "text-emerald-700" : "text-amber-700"}`}>{merchant ? `${merchant} · numéro secret enregistré` : "Aucun numéro"}</span>
        </div>
        <p className="mt-1 text-sm text-slate-600">
          Gain réel à verser : <strong className="text-ink">{formatFCFA(gain.payable)}</strong>, le jour de la vente, frais déduits.
        </p>
        {payouts.length > 0 && (
          <ul className="mt-3 divide-y divide-slate-100 text-sm">
            {payouts.map((p) => (
              <li key={p.id} className="flex flex-wrap justify-between gap-x-4 py-2.5">
                <span>
                  <span className="font-semibold">{formatFCFA(p.amount)}</span> · {formatDateTime(p.createdAt)}
                  {p.lastError && <span className="block text-xs font-semibold text-flame">{p.lastError}</span>}
                </span>
                <span className="font-semibold">{p.status === "CONFIRMED" ? "Versé" : p.status === "PENDING" ? "En cours" : "Refusé"}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="card mt-6 p-6">
        <h2 className="text-lg font-bold">Informations légales</h2>
        <p className="mb-4 mt-1 text-sm text-slate-600">Affichées dans les mentions légales, les conditions et la politique de confidentialité.</p>
        <LegalForm info={legal} />
      </section>
      <section className="card mt-6 p-6">
        <h2 className="text-lg font-bold">Journal de l&apos;administration</h2>
        <ul className="mt-3 divide-y divide-slate-100 text-sm">
          {journal.map((e) => (
            <li key={e.id} className="py-2.5">
              <span className="font-semibold">{eventLabel(e.type)}</span>
              {e.detail && <> · {e.detail}</>}
              <span className="block text-xs text-slate-500">
                {formatDateTime(e.createdAt)} · {e.user.name}
              </span>
            </li>
          ))}
          {journal.length === 0 && <li className="py-2.5 text-slate-500">Aucune action pour le moment.</li>}
        </ul>
      </section>
    </div>
  );
}
