import type { Metadata } from "next";
import Link from "next/link";
import { BadgePercent, ChevronRight, Download, Settings, Star, UserPlus, Users } from "lucide-react";
import { PageHeader } from "@/components/dashboard-ui";
import { requireStore } from "@/lib/auth";

export const metadata: Metadata = { title: "Autres" };

export default async function MorePage({ params }: PageProps<"/dashboard/[storeId]/more">) {
  const { storeId } = await params;
  const { isOwner } = await requireStore(storeId);
  const base = `/dashboard/${storeId}`;
  const links = [
    ...(isOwner ? [{ href: `${base}/settings`, label: "Paramètres", icon: Settings }] : []),
    { href: `${base}/more/customers`, label: "Clients", icon: Users },
    { href: `${base}/more/promotions`, label: "Promotions", icon: BadgePercent },
    { href: `${base}/more/reviews`, label: "Avis", icon: Star },
    ...(isOwner ? [{ href: `${base}/more/team`, label: "Équipe", icon: UserPlus }] : []),
  ];
  const files = [
    { type: "sales", label: "Ventes" },
    { type: "customers", label: "Clients" },
    ...(isOwner ? [{ type: "transactions", label: "Transactions" }] : []),
  ];

  return (
    <div>
      <PageHeader title="Autres" />
      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {links.map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} className="card flex items-center gap-4 p-5 transition hover:border-brand-200 hover:shadow-sm">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand">
              <Icon size={21} />
            </span>
            <span className="min-w-0 flex-1 font-bold">{label}</span>
            <ChevronRight size={18} className="text-slate-400" />
          </Link>
        ))}
      </div>
      <section className="card mt-6 p-6">
        <h2 className="text-lg font-bold">Exporter (Excel)</h2>
        <div className="mt-4 flex flex-wrap gap-3">
          {files.map((f) => (
            <a key={f.type} href={`${base}/export/${f.type}`} className="btn-outline">
              <Download size={16} /> {f.label}
            </a>
          ))}
        </div>
      </section>
    </div>
  );
}
