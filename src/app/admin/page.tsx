import Link from "next/link";
import { FlaskConical } from "lucide-react";
import { PageHeader } from "@/components/dashboard-ui";
import { requireAdmin } from "@/lib/auth";
import { getCommissionPercent } from "@/lib/commission";
import { emailConfigured } from "@/lib/email";
import { formatFCFA, formatNumber } from "@/lib/format";
import { countedSales, paymentsAreLive } from "@/lib/payments";
import { prisma } from "@/lib/prisma";
import { CommissionForm } from "./forms";

export default async function AdminPage() {
  await requireAdmin();
  const [users, stores, sales, pending, percent] = await Promise.all([
    prisma.user.count(),
    prisma.store.count(),
    prisma.order.aggregate({ where: { status: "COMPLETED", ...countedSales() }, _count: true, _sum: { total: true, fees: true } }),
    prisma.withdrawal.aggregate({ where: { status: "PENDING", ...countedSales() }, _count: true, _sum: { amount: true } }),
    getCommissionPercent(),
  ]);
  const services = [
    { label: "Paiements réels", ok: paymentsAreLive(), off: "mode test" },
    { label: "E-mails (Resend)", ok: emailConfigured(), off: "non configurés" },
    { label: "Stockage de fichiers (Blob)", ok: Boolean(process.env.BLOB_READ_WRITE_TOKEN), off: "non configuré" },
    { label: "Relances automatiques", ok: Boolean(process.env.CRON_SECRET), off: "CRON_SECRET manquant" },
  ];

  return (
    <div>
      <PageHeader title="Administration" description="Vue d'ensemble de la plateforme." />
      {!paymentsAreLive() && (
        <p className="mt-6 flex items-start gap-2 rounded-xl bg-sun-50 px-4 py-3 text-sm font-medium text-amber-800">
          <FlaskConical size={16} className="mt-0.5 shrink-0" /> Mode test : les montants sont fictifs. Ne versez aucun argent réel aux vendeurs.
        </p>
      )}
      <dl className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
        {[
          ["Vendeurs inscrits", formatNumber(users)],
          ["Boutiques", formatNumber(stores)],
          ["Ventes", formatNumber(sales._count)],
          ["Volume des ventes", formatFCFA(sales._sum.total ?? 0)],
          ["Commissions SADO", formatFCFA(sales._sum.fees ?? 0)],
          [`Retraits à traiter (${pending._count})`, formatFCFA(pending._sum.amount ?? 0)],
        ].map(([label, value]) => (
          <div key={label} className="card p-5">
            <dt className="text-sm font-semibold text-slate-600">{label}</dt>
            <dd className="mt-2 text-xl font-extrabold tracking-tight">{value}</dd>
          </div>
        ))}
      </dl>
      {pending._count > 0 && (
        <Link href="/admin/withdrawals" className="btn-primary mt-4">Traiter les retraits</Link>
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
    </div>
  );
}
