import type { Metadata } from "next";
import type { Prisma } from "@prisma/client";
import { Download, MessageCircle, Users } from "lucide-react";
import { EmptyState, PAGE_SIZE, PageHeader, Pagination, SearchBox, pageNumber, searchText } from "@/components/dashboard-ui";
import { requireStore } from "@/lib/auth";
import { formatDate, formatFCFA } from "@/lib/format";
import { whatsappLink } from "@/lib/links";
import { countedSales } from "@/lib/payments";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Clients" };

export default async function CustomersPage({ params, searchParams }: PageProps<"/dashboard/[storeId]/more/customers">) {
  const { storeId } = await params;
  await requireStore(storeId);
  const sp = await searchParams;
  const q = searchText(sp.q);
  const page = pageNumber(sp.page);
  const contains = { contains: q, mode: "insensitive" as const };
  const where: Prisma.CustomerWhereInput = {
    storeId,
    ...(q && { OR: [{ firstName: contains }, { lastName: contains }, { email: contains }, { phone: contains }] }),
  };
  const [count, customers] = await Promise.all([
    prisma.customer.count({ where }),
    prisma.customer.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: { orders: { where: { status: "COMPLETED", ...countedSales() }, select: { total: true } } },
    }),
  ]);
  const base = `/dashboard/${storeId}/more/customers`;

  return (
    <div>
      <PageHeader title="Clients" description="Toutes les personnes qui ont commandé chez vous." back={{ href: `/dashboard/${storeId}/more`, label: "Autres" }}>
        <a href={`/dashboard/${storeId}/export/customers`} className="btn-outline">
          <Download size={16} /> Exporter (CSV)
        </a>
      </PageHeader>

      {count === 0 && !q ? (
        <EmptyState icon={Users} title="Aucun client pour le moment" text="Chaque personne qui passe commande est ajoutée ici automatiquement." />
      ) : (
        <>
          <div className="mt-6 flex justify-end">
            <SearchBox q={q} placeholder="Nom, e-mail, téléphone" />
          </div>
          {customers.length === 0 ? (
            <p className="card mt-4 px-6 py-12 text-center text-sm text-slate-500">Aucun client ne correspond à votre recherche.</p>
          ) : (
            <ul className="card mt-4 divide-y divide-slate-100 overflow-hidden">
              {customers.map((c) => (
                <li key={c.id} className="flex items-center gap-4 px-4 py-3.5 text-sm sm:px-5">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">
                      {c.firstName} {c.lastName}
                    </span>
                    <span className="block truncate text-slate-500">
                      {c.email} · {c.phone}
                    </span>
                  </span>
                  <span className="hidden text-xs text-slate-500 sm:block">depuis le {formatDate(c.createdAt)}</span>
                  <span className="text-right">
                    <span className="block font-bold">{formatFCFA(c.orders.reduce((sum, o) => sum + o.total, 0))}</span>
                    <span className="block text-xs text-slate-500">
                      {c.orders.length} achat{c.orders.length > 1 ? "s" : ""}
                    </span>
                  </span>
                  <a href={whatsappLink(c.phone)} target="_blank" rel="noopener noreferrer" className="btn-outline px-2.5 py-2" aria-label={`Écrire à ${c.firstName} sur WhatsApp`}>
                    <MessageCircle size={16} />
                  </a>
                </li>
              ))}
            </ul>
          )}
          <Pagination base={base} params={q ? { q } : {}} page={page} total={count} />
        </>
      )}
    </div>
  );
}
