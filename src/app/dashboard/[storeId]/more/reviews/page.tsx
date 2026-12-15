import type { Metadata } from "next";
import { Eye, EyeOff, Star } from "lucide-react";
import { ActionButton } from "@/components/action-button";
import { Badge, EmptyState, PAGE_SIZE, PageHeader, Pagination, pageNumber } from "@/components/dashboard-ui";
import { Stars } from "@/components/stars";
import { requireStore } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { setReviewVisible } from "./actions";

export const metadata: Metadata = { title: "Avis" };

export default async function ReviewsPage({ params, searchParams }: PageProps<"/dashboard/[storeId]/more/reviews">) {
  const { storeId } = await params;
  const { store } = await requireStore(storeId);
  const page = pageNumber((await searchParams).page);
  const where = { product: { storeId } };
  const [stats, reviews] = await Promise.all([
    prisma.review.aggregate({ where, _count: true, _avg: { rating: true } }),
    prisma.review.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE, include: { product: { select: { name: true } } } }),
  ]);

  return (
    <div>
      <PageHeader title="Avis" description="Seuls vos acheteurs peuvent laisser un avis, depuis leur page d'accès." back={{ href: `/dashboard/${storeId}/more`, label: "Autres" }}>
        {stats._count > 0 && (
          <span className="flex items-center gap-2 text-sm font-semibold">
            <Stars rating={stats._avg.rating ?? 0} /> {(stats._avg.rating ?? 0).toFixed(1).replace(".", ",")} sur 5 · {stats._count} avis
          </span>
        )}
      </PageHeader>
      {!store.showReviews && (
        <p className="mt-6 rounded-xl bg-sun-50 px-4 py-3 text-sm font-medium text-amber-800">Les avis sont désactivés dans les paramètres : ils n&apos;apparaissent pas sur votre boutique.</p>
      )}
      {stats._count === 0 ? (
        <EmptyState icon={Star} title="Aucun avis pour le moment" text="Après un achat, vos clients sont invités à noter le produit." />
      ) : (
        <ul className="card mt-6 divide-y divide-slate-100 overflow-hidden">
          {reviews.map((r) => (
            <li key={r.id} className="flex flex-wrap items-start gap-x-4 gap-y-3 px-4 py-4 text-sm sm:px-5">
              <div className="min-w-0 flex-1 basis-64">
                <p className="flex flex-wrap items-center gap-2">
                  <Stars rating={r.rating} /> <strong>{r.authorName}</strong> <span className="text-slate-500">{formatDate(r.createdAt)}</span>
                </p>
                <p className="mt-0.5 text-xs text-slate-500">{r.product.name}</p>
                {r.comment && <p className="mt-2 whitespace-pre-line break-words text-slate-700">{r.comment}</p>}
              </div>
              <Badge tone={r.approved ? "green" : "gray"}>{r.approved ? "Visible" : "Masqué"}</Badge>
              <ActionButton action={setReviewVisible.bind(null, storeId, r.id, !r.approved)} className="btn-outline px-3 py-2">
                {r.approved ? <EyeOff size={16} /> : <Eye size={16} />} {r.approved ? "Masquer" : "Afficher"}
              </ActionButton>
            </li>
          ))}
        </ul>
      )}
      <Pagination base={`/dashboard/${storeId}/more/reviews`} page={page} total={stats._count} />
    </div>
  );
}
