import type { Metadata } from "next";
import { BadgePercent, Trash2 } from "lucide-react";
import { ActionButton } from "@/components/action-button";
import { Badge, EmptyState, PageHeader } from "@/components/dashboard-ui";
import { requireStore } from "@/lib/auth";
import { formatDate, formatFCFA } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { deletePromotion, togglePromotion } from "./actions";
import { PromotionForm } from "./promotion-form";

export const metadata: Metadata = { title: "Codes promo" };

export default async function PromotionsPage({ params }: PageProps<"/dashboard/[storeId]/more/promotions">) {
  const { storeId } = await params;
  await requireStore(storeId);
  const [promotions, products] = await Promise.all([
    prisma.promotion.findMany({ where: { storeId }, orderBy: { createdAt: "desc" }, include: { product: { select: { name: true } } } }),
    prisma.product.findMany({ where: { storeId, pricingType: "FIXED" }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  const now = new Date();

  return (
    <div>
      <PageHeader
        title="Codes promo"
        description="Le client saisit le code au moment de payer. Ajoutez ?promo=VOTRECODE au lien d'un produit pour le préremplir."
        back={{ href: `/dashboard/${storeId}/more`, label: "Autres" }}
      />
      <section className="card mt-6 p-6">
        <h2 className="mb-4 text-lg font-bold">Nouveau code</h2>
        <PromotionForm storeId={storeId} products={products} />
      </section>

      {promotions.length === 0 ? (
        <EmptyState icon={BadgePercent} title="Aucun code promo" text="Créez un premier code et partagez-le avec vos clients." />
      ) : (
        <ul className="card mt-6 divide-y divide-slate-100 overflow-hidden">
          {promotions.map((p) => {
            const expired = p.endsAt !== null && p.endsAt < now;
            const used = p.maxUses !== null && p.uses >= p.maxUses;
            const upcoming = p.startsAt !== null && p.startsAt > now;
            return (
              <li key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-4 text-sm sm:px-5">
                <span className="min-w-0 flex-1 basis-56">
                  <span className="block font-bold">
                    {p.code} · -{p.type === "PERCENT" ? `${p.value} %` : formatFCFA(p.value)}
                  </span>
                  <span className="block text-slate-500">
                    {p.product?.name ?? "Tous les produits à prix fixe"}
                    {p.startsAt && ` · du ${formatDate(p.startsAt)}`}
                    {p.endsAt && ` · jusqu'au ${formatDate(p.endsAt)}`}
                  </span>
                </span>
                <span className="text-slate-500">
                  {p.uses}
                  {p.maxUses !== null && ` / ${p.maxUses}`} utilisation{p.uses > 1 ? "s" : ""}
                </span>
                {!p.active ? (
                  <Badge tone="gray">Désactivé</Badge>
                ) : expired ? (
                  <Badge tone="red">Expiré</Badge>
                ) : used ? (
                  <Badge tone="red">Épuisé</Badge>
                ) : upcoming ? (
                  <Badge tone="blue">À venir</Badge>
                ) : (
                  <Badge tone="green">Actif</Badge>
                )}
                <ActionButton action={togglePromotion.bind(null, storeId, p.id, !p.active)} className="btn-outline px-3 py-2">
                  {p.active ? "Désactiver" : "Activer"}
                </ActionButton>
                <ActionButton action={deletePromotion.bind(null, storeId, p.id)} confirm={`Supprimer le code ${p.code} ?`} label="Supprimer" className="btn-outline px-2.5 py-2 text-flame">
                  <Trash2 size={16} />
                </ActionButton>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
