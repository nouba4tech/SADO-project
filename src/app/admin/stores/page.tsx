import { PAGE_SIZE, PageHeader, Pagination, SearchBox, pageNumber, searchText } from "@/components/dashboard-ui";
import { ActionButton } from "@/components/action-button";
import { requireAdmin } from "@/lib/auth";
import { formatDate, formatFCFA } from "@/lib/format";
import { countedSales } from "@/lib/payments";
import { prisma } from "@/lib/prisma";
import { restoreStore } from "../actions";
import { SuspendForm } from "../forms";

export default async function AdminStoresPage({ searchParams }: PageProps<"/admin/stores">) {
  await requireAdmin();
  const sp = await searchParams;
  const q = searchText(sp.q);
  const page = pageNumber(sp.page);
  const contains = { contains: q, mode: "insensitive" as const };
  const where = q ? { OR: [{ name: contains }, { slug: contains }, { owner: { email: contains } }] } : {};
  const [count, stores] = await Promise.all([
    prisma.store.count({ where }),
    prisma.store.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: { owner: { select: { name: true, email: true } }, _count: { select: { products: true } } },
    }),
  ]);
  const sales = await prisma.order.groupBy({
    by: ["storeId"],
    where: { storeId: { in: stores.map((s) => s.id) }, status: "COMPLETED", ...countedSales() },
    _count: true,
    _sum: { total: true },
  });

  return (
    <div>
      <PageHeader title="Boutiques">
        <SearchBox q={q} placeholder="Nom, adresse, e-mail" />
      </PageHeader>
      {stores.length === 0 ? (
        <p className="card mt-6 px-6 py-12 text-center text-sm text-slate-500">Aucune boutique trouvée.</p>
      ) : (
        <ul className="card mt-6 divide-y divide-slate-100 overflow-hidden text-sm">
          {stores.map((s) => {
            const stat = sales.find((x) => x.storeId === s.id);
            return (
              <li key={s.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4">
                <span className="min-w-0 flex-1 basis-60">
                  <a href={`/s/${s.slug}`} target="_blank" rel="noopener noreferrer" className="font-semibold hover:underline">{s.name}</a>
                  <span className="block truncate text-slate-500">
                    {s.owner.name} · {s.owner.email}
                  </span>
                  {s.suspendedAt && <span className="block text-xs font-semibold text-flame">Suspendue : {s.suspendedReason}</span>}
                </span>
                <span className="text-xs text-slate-500">
                  créée le {formatDate(s.createdAt)} · {s._count.products} produit{s._count.products > 1 ? "s" : ""}
                </span>
                <span className="text-right">
                  <span className="block font-bold">{formatFCFA(stat?._sum.total ?? 0)}</span>
                  <span className="block text-xs text-slate-500">
                    {stat?._count ?? 0} vente{(stat?._count ?? 0) > 1 ? "s" : ""}
                  </span>
                </span>
                {s.suspendedAt ? (
                  <ActionButton action={restoreStore.bind(null, s.id)} className="text-xs font-semibold text-brand hover:underline">Rétablir</ActionButton>
                ) : (
                  <SuspendForm storeId={s.id} />
                )}
              </li>
            );
          })}
        </ul>
      )}
      <Pagination base="/admin/stores" params={q ? { q } : {}} page={page} total={count} />
    </div>
  );
}
