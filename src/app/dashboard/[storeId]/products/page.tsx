import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Boxes, ImageIcon, Plus, Search } from "lucide-react";
import { requireStore } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { StatusBadge, priceLabel } from "@/components/product-ui";
import { ShareButton } from "@/components/share";
import { appUrl } from "@/lib/app-url";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Produits" };

const FILTERS = [
  { key: "all", label: "Tous" },
  { key: "published", label: "Publiés" },
  { key: "draft", label: "Brouillons" },
] as const;


export default async function ProductsPage({ params, searchParams }: PageProps<"/dashboard/[storeId]/products">) {
  const { storeId } = await params;
  const { store } = await requireStore(storeId);
  const sp = await searchParams;
  const filter = FILTERS.some((f) => f.key === sp.status) ? (sp.status as string) : "all";
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 80) : "";

  const [products, counts] = await Promise.all([
    prisma.product.findMany({
      where: {
        storeId,
        ...(filter === "published" ? { status: "PUBLISHED" } : filter === "draft" ? { status: "DRAFT" } : {}),
        ...(q ? { name: { contains: q, mode: "insensitive" } } : {}),
      },
      orderBy: { updatedAt: "desc" },
      select: {
        id: true,
        name: true,
        slug: true,
        type: true,
        status: true,
        pricingType: true,
        price: true,
        minPrice: true,
        coverUrl: true,
        updatedAt: true,
        _count: { select: { orderItems: true, files: true } },
      },
    }),
    prisma.product.groupBy({ by: ["status"], where: { storeId }, _count: true }),
  ]);

  const total = counts.reduce((sum, c) => sum + c._count, 0);
  const countFor = (key: string) =>
    key === "all" ? total : (counts.find((c) => c.status === (key === "published" ? "PUBLISHED" : "DRAFT"))?._count ?? 0);
  const base = `/dashboard/${storeId}/products`;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Produits</h1>
          <p className="mt-1 text-sm text-slate-500">Vos produits digitaux et services, publiés ou en préparation.</p>
        </div>
        <Link href={`${base}/new`} className="btn-primary">
          <Plus size={18} /> Nouveau produit
        </Link>
      </div>

      {total === 0 ? (
        <div className="card mt-6 flex flex-col items-center px-6 py-16 text-center">
          <span className="grid h-14 w-14 place-items-center rounded-2xl bg-brand-50 text-brand">
            <Boxes size={26} />
          </span>
          <p className="mt-5 text-lg font-bold">Créez votre premier produit</p>
          <p className="mt-1 max-w-md text-sm text-slate-500">
            Un ebook, une formation, un template, un coaching… Ajoutez une image, un prix et le fichier à livrer : SADO s&apos;occupe du reste.
          </p>
          <Link href={`${base}/new`} className="btn-primary mt-6">
            <Plus size={18} /> Ajouter un produit
          </Link>
        </div>
      ) : (
        <>
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <nav className="flex gap-1 rounded-xl bg-slate-100 p-1">
              {FILTERS.map((f) => {
                const active = f.key === filter;
                const href = `${base}?${new URLSearchParams({ ...(f.key !== "all" ? { status: f.key } : {}), ...(q ? { q } : {}) })}`;
                return (
                  <Link
                    key={f.key}
                    href={href}
                    className={`rounded-lg px-3 py-1.5 text-sm font-semibold transition ${active ? "bg-white text-ink shadow-sm" : "text-slate-500 hover:text-ink"}`}
                  >
                    {f.label} <span className="text-slate-400">{countFor(f.key)}</span>
                  </Link>
                );
              })}
            </nav>
            <form className="relative w-full sm:w-64">
              {filter !== "all" && <input type="hidden" name="status" value={filter} />}
              <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input name="q" defaultValue={q} placeholder="Rechercher un produit" className="field !mt-0 pl-9" />
            </form>
          </div>

          {products.length === 0 ? (
            <p className="card mt-4 px-6 py-12 text-center text-sm text-slate-500">Aucun produit ne correspond à votre recherche.</p>
          ) : (
            <ul className="card mt-4 divide-y divide-slate-100 overflow-hidden">
              {products.map((p) => (
                <li key={p.id} className="flex items-center pr-3 transition hover:bg-slate-50 sm:pr-5">
                  <Link href={`${base}/${p.id}`} className="flex min-w-0 flex-1 items-center gap-4 px-4 py-3 sm:px-5">
                    <span className="relative grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-xl bg-slate-100">
                      {p.coverUrl ? (
                        <Image src={p.coverUrl} alt="" fill sizes="56px" className="object-cover" />
                      ) : (
                        <ImageIcon size={20} className="text-slate-300" />
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{p.name}</span>
                      <span className="mt-0.5 block text-xs text-slate-500">
                        {p.type === "DIGITAL" ? `Produit digital · ${p._count.files} fichier${p._count.files > 1 ? "s" : ""}` : "Service"} · modifié le{" "}
                        {formatDate(p.updatedAt)}
                      </span>
                    </span>
                    <span className="hidden text-right text-sm sm:block">
                      <span className="block font-bold">{priceLabel(p)}</span>
                      <span className="block text-xs text-slate-500">
                        {p._count.orderItems} vente{p._count.orderItems > 1 ? "s" : ""}
                      </span>
                    </span>
                    <StatusBadge status={p.status} />
                  </Link>
                  {p.status === "PUBLISHED" && <ShareButton url={`${appUrl()}/s/${store.slug}/${p.slug}`} title={p.name} text={p.name} label="" className="btn-outline px-2.5" />}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
