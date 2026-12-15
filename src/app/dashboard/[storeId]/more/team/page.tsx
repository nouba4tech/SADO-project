import type { Metadata } from "next";
import { Trash2 } from "lucide-react";
import { ActionButton } from "@/components/action-button";
import { Badge, PageHeader } from "@/components/dashboard-ui";
import { requireStoreOwner } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { removeMember } from "./actions";
import { MemberForm } from "./member-form";

export const metadata: Metadata = { title: "Équipe" };

export default async function TeamPage({ params }: PageProps<"/dashboard/[storeId]/more/team">) {
  const { storeId } = await params;
  const { user } = await requireStoreOwner(storeId);
  const members = await prisma.storeMember.findMany({
    where: { storeId },
    orderBy: { createdAt: "asc" },
    include: { user: { select: { name: true, email: true } } },
  });

  return (
    <div>
      <PageHeader
        title="Équipe"
        description="Un membre gère les produits, les ventes et les clients. Les retraits, les paramètres et l'équipe restent réservés à vous."
        back={{ href: `/dashboard/${storeId}/more`, label: "Autres" }}
      />
      <section className="card mt-6 p-6">
        <h2 className="mb-4 text-lg font-bold">Ajouter un membre</h2>
        <MemberForm storeId={storeId} />
      </section>
      <ul className="card mt-6 divide-y divide-slate-100 overflow-hidden text-sm">
        <li className="flex items-center gap-4 px-5 py-4">
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">{user.name}</span>
            <span className="block truncate text-slate-500">{user.email}</span>
          </span>
          <Badge tone="blue">Propriétaire</Badge>
        </li>
        {members.map((m) => (
          <li key={m.id} className="flex items-center gap-4 px-5 py-4">
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">{m.user.name}</span>
              <span className="block truncate text-slate-500">{m.user.email}</span>
            </span>
            <Badge tone="gray">Membre</Badge>
            <ActionButton
              action={removeMember.bind(null, storeId, m.id)}
              confirm={`Retirer ${m.user.name} de l'équipe ?`}
              label={`Retirer ${m.user.name}`}
              className="btn-outline px-2.5 py-2 text-flame"
            >
              <Trash2 size={16} />
            </ActionButton>
          </li>
        ))}
      </ul>
    </div>
  );
}
