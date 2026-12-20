import Link from "next/link";
import { FlaskConical } from "lucide-react";
import { PageHeader } from "@/components/dashboard-ui";
import { requireAdmin } from "@/lib/auth";
import { getCommissionPercent } from "@/lib/commission";
import { emailConfigured } from "@/lib/email";
import { formatDateTime, formatFCFA, formatNumber } from "@/lib/format";
import { getLegalInfo } from "@/lib/legal";
import { merchantGain, merchantLabel, treasury } from "@/lib/merchant";
import { eventLabel } from "@/lib/security-events";
import { countedSales, paymentMode, paymentsAreLive } from "@/lib/payments";
import { prisma } from "@/lib/prisma";
import { CommissionForm, LegalForm } from "./forms";

export default async function AdminPage() {
  await requireAdmin();
  const mode = paymentMode();
  const [users, stores, sales, pending, percent, collected, paidOut, duplicates] = await Promise.all([
    prisma.user.count(),
    prisma.store.count(),
    prisma.order.aggregate({ where: { status: "COMPLETED", ...countedSales() }, _count: true, _sum: { total: true, fees: true, paymentFee: true } }),
    prisma.withdrawal.aggregate({ where: { status: "PENDING", ...countedSales() }, _count: true, _sum: { amount: true } }),
    getCommissionPercent(),
    prisma.payment.aggregate({ where: { status: "SUCCEEDED", ...countedSales() }, _sum: { fee: true } }),
    prisma.withdrawal.aggregate({ where: { status: "CONFIRMED", ...countedSales() }, _sum: { fee: true } }),
    // Client débité deux fois pour la même commande : à rembourser.
    prisma.$queryRaw<{ reference: string; phone: string; amount: number }[]>`
      SELECT o."reference", p."phone", p."amountFcfa" AS "amount" FROM "Payment" p JOIN "Order" o ON o."id" = p."orderId"
      WHERE p."status" = 'SUCCEEDED' AND p."test" = false AND p."externalId" IS DISTINCT FROM o."paymentRef" LIMIT 20`,
  ]);
  const merchant = merchantLabel();
  const [cards, waiting, legal, gain, payouts, journal] = await Promise.all([
    prisma.payment.groupBy({ by: ["currency"], where: { status: "SUCCEEDED", test: false, gateway: "MONEROO" }, _sum: { amount: true } }),
    prisma.kyc.count({ where: { status: "PENDING" } }),
    getLegalInfo(),
    merchantGain(),
    prisma.merchantPayout.findMany({ orderBy: { createdAt: "desc" }, take: 5 }),
    prisma.securityEvent.findMany({ where: { type: { startsWith: "ADMIN_" } }, orderBy: { createdAt: "desc" }, take: 10, include: { user: { select: { name: true } } } }),
  ]);
  const funds = mode === "live" ? await treasury(gain.owed) : null;
  const gatewayFees = (collected._sum.fee ?? 0) + (paidOut._sum.fee ?? 0);
  const services = [
    { label: "Paiements réels (Monerails)", ok: mode === "live", off: mode === "sandbox" ? "bac à sable" : "simulation" },
    { label: "Cartes bancaires (Moneroo)", ok: mode === "live" && Boolean(process.env.MONEROO_SECRET_KEY), off: mode === "simulation" ? "simulation" : "clé manquante" },
    { label: "E-mails et code à chaque connexion", ok: emailConfigured(), off: "non configurés" },
    { label: "Stockage de fichiers (Blob)", ok: Boolean(process.env.BLOB_READ_WRITE_TOKEN), off: "non configuré" },
    { label: "Relances automatiques", ok: Boolean(process.env.CRON_SECRET), off: "CRON_SECRET manquant" },
  ];

  return (
    <div>
      <PageHeader title="Administration" description="Vue d'ensemble de la plateforme." />
      {!paymentsAreLive() && (
        <p className="mt-6 flex items-start gap-2 rounded-xl bg-sun-50 px-4 py-3 text-sm font-medium text-amber-800">
          <FlaskConical size={16} className="mt-0.5 shrink-0" /> Mode test : les montants sont fictifs, aucun argent ne circule.
        </p>
      )}
      <dl className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {[
          ["Vendeurs inscrits", formatNumber(users)],
          ["Boutiques", formatNumber(stores)],
          ["Ventes", formatNumber(sales._count)],
          ["Volume des ventes", formatFCFA(sales._sum.total ?? 0)],
          ["Commissions SaDo", formatFCFA(sales._sum.fees ?? 0)],
          ["Frais du prestataire", formatFCFA(gatewayFees)],
          ["Marge nette SaDo", formatFCFA((sales._sum.fees ?? 0) + (sales._sum.paymentFee ?? 0) - gatewayFees)],
          [`Retraits en cours (${pending._count})`, formatFCFA(pending._sum.amount ?? 0)],
        ].map(([label, value]) => (
          <div key={label} className="card p-5">
            <dt className="text-sm font-semibold text-slate-600">{label}</dt>
            <dd className="mt-2 text-xl font-extrabold tracking-tight">{value}</dd>
          </div>
        ))}
      </dl>
      {duplicates.length > 0 && (
        <section className="mt-6 rounded-2xl border border-flame/20 bg-flame-50 p-5 text-sm text-flame">
          <h2 className="font-bold">Clients débités deux fois, à rembourser</h2>
          <ul className="mt-2 space-y-1">
            {duplicates.map((d, i) => (
              <li key={i}>
                {d.reference} · {d.phone} · {formatFCFA(d.amount)}
              </li>
            ))}
          </ul>
        </section>
      )}
      {(funds || cards.length > 0) && (
        <section className="card mt-6 p-5 text-sm">
          <h2 className="font-bold">Trésorerie par devise</h2>
          <p className="mt-1 text-slate-600">Chaque vendeur est payé avec l&apos;argent reçu dans sa devise. S&apos;il en manque, demandez la conversion à Monerails : les retraits repartent seuls.</p>
          <ul className="mt-3 divide-y divide-slate-100">
            {funds
              ?.filter((f) => f.local > 0 || f.due > 0)
              .map((f) => (
                <li key={f.currency} className="flex flex-wrap justify-between gap-x-4 gap-y-1 py-2">
                  <strong>
                    {formatNumber(f.local)} {f.currency}
                  </strong>
                  <span className="text-slate-600">dû aux vendeurs : {formatFCFA(f.due)}</span>
                  <span className={f.missing > 0 ? "font-semibold text-flame" : "font-semibold text-emerald-700"}>{f.missing > 0 ? `manque ${formatFCFA(f.missing)}` : "suffisant"}</span>
                </li>
              ))}
            {cards.map((c) => (
              <li key={c.currency} className="py-2">
                <strong>
                  {formatNumber(c._sum.amount ?? 0)} {c.currency}
                </strong>{" "}
                reçus par carte (Moneroo), à transférer vers Monerails
              </li>
            ))}
          </ul>
        </section>
      )}
      {waiting > 0 && (
        <Link href="/admin/kyc" className="btn-primary mr-3 mt-4">Identités à vérifier : {waiting}</Link>
      )}
      {pending._count > 0 && (
        <Link href="/admin/withdrawals?status=pending" className="btn-outline mt-4">Voir les retraits en cours</Link>
      )}
      <div className="mt-6 grid gap-6 md:grid-cols-2">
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
              <span className="font-semibold">{eventLabel(e.type)}</span>{e.detail && <> · {e.detail}</>}
              <span className="block text-xs text-slate-500">{formatDateTime(e.createdAt)} · {e.user.name}</span>
            </li>
          ))}
          {journal.length === 0 && <li className="py-2.5 text-slate-500">Aucune action pour le moment.</li>}
        </ul>
      </section>
    </div>
  );
}
