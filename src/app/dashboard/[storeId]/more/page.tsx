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
    ...(isOwner ? [{ href: `${base}/settings`, label: "Paramètres", text: "Logo, couleur, modèle, adresse, pixels et compte de retrait.", icon: Settings }] : []),
    { href: `${base}/more/customers`, label: "Clients", text: "Vos acheteurs, leurs contacts et leurs achats.", icon: Users },
    { href: `${base}/more/promotions`, label: "Promotions", text: "Des codes de réduction à partager avec vos clients.", icon: BadgePercent },
    { href: `${base}/more/reviews`, label: "Avis", text: "Les avis laissés par vos acheteurs.", icon: Star },
    ...(isOwner ? [{ href: `${base}/more/team`, label: "Équipe", text: "Les personnes qui gèrent la boutique avec vous.", icon: UserPlus }] : []),
  ];
  const files = [
    { type: "sales", label: "Ventes" },
    { type: "customers", label: "Clients" },
    ...(isOwner ? [{ type: "transactions", label: "Transactions" }] : []),
  ];

  return (
    <div>
      <PageHeader title="Autres" />
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        {links.map(({ href, label, text, icon: Icon }) => (
          <Link key={href} href={href} className="card flex items-center gap-4 p-5 transition hover:border-brand-200 hover:shadow-sm">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand">
              <Icon size={21} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-bold">{label}</span>
              <span className="block text-sm text-slate-500">{text}</span>
            </span>
            <ChevronRight size={18} className="text-slate-400" />
          </Link>
        ))}
      </div>
      <section className="card mt-6 p-6">
        <h2 className="text-lg font-bold">Exporter vos données</h2>
        <p className="mt-1 text-sm text-slate-500">Fichiers CSV, à ouvrir avec Excel ou Google Sheets.</p>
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
