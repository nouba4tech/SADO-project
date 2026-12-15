import type { Metadata } from "next";
import { Send, Trash2, Zap } from "lucide-react";
import { ActionButton } from "@/components/action-button";
import { Badge, EmptyState, PageHeader } from "@/components/dashboard-ui";
import { requireStore } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { webhookEventLabel } from "@/lib/webhook-events";
import { deleteWebhook, testWebhook, toggleWebhook } from "./actions";
import { WebhookForm } from "./webhook-form";

export const metadata: Metadata = { title: "Automatisation" };

export default async function AutomationsPage({ params }: PageProps<"/dashboard/[storeId]/automations">) {
  const { storeId } = await params;
  await requireStore(storeId);
  const [webhooks, products] = await Promise.all([
    prisma.webhook.findMany({ where: { storeId }, orderBy: { createdAt: "desc" }, include: { product: { select: { name: true } } } }),
    prisma.product.findMany({ where: { storeId }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);

  return (
    <div>
      <PageHeader title="Automatisation" description="Un webhook envoie chaque vente vers un autre outil : Make, Zapier, n8n ou votre propre site." />
      <section className="card mt-6 p-6">
        <h2 className="mb-4 text-lg font-bold">Nouveau webhook</h2>
        <WebhookForm storeId={storeId} products={products} />
      </section>

      {webhooks.length === 0 ? (
        <EmptyState icon={Zap} title="Aucun webhook" text="Collez ci-dessus l'adresse fournie par votre outil pour recevoir vos ventes en direct." />
      ) : (
        <ul className="mt-6 space-y-4">
          {webhooks.map((w) => {
            const ok = w.lastStatus !== null && w.lastStatus >= 200 && w.lastStatus < 300;
            return (
              <li key={w.id} className="card p-5 text-sm">
                <div className="flex flex-wrap items-start gap-x-4 gap-y-3">
                  <div className="min-w-0 flex-1 basis-64">
                    <p className="font-bold">{w.name}</p>
                    <p className="break-all text-slate-500">{w.url}</p>
                    <p className="mt-1 text-xs text-slate-500">
                      {webhookEventLabel(w.event)} · {w.product?.name ?? "tous les produits"}
                    </p>
                  </div>
                  <Badge tone={w.active ? "green" : "gray"}>{w.active ? "Actif" : "Désactivé"}</Badge>
                  <div className="flex flex-wrap items-start gap-2">
                    <ActionButton action={testWebhook.bind(null, storeId, w.id)} className="btn-outline px-3 py-2">
                      <Send size={16} /> Tester
                    </ActionButton>
                    <ActionButton action={toggleWebhook.bind(null, storeId, w.id, !w.active)} className="btn-outline px-3 py-2">
                      {w.active ? "Désactiver" : "Activer"}
                    </ActionButton>
                    <ActionButton action={deleteWebhook.bind(null, storeId, w.id)} confirm={`Supprimer le webhook « ${w.name} » ?`} label="Supprimer" className="btn-outline px-2.5 py-2 text-flame">
                      <Trash2 size={16} />
                    </ActionButton>
                  </div>
                </div>
                {w.lastSentAt && (
                  <p className={`mt-3 text-xs font-medium ${ok ? "text-emerald-700" : "text-flame"}`}>
                    Dernier envoi le {formatDateTime(w.lastSentAt)} : {ok ? `reçu (code ${w.lastStatus})` : w.lastStatus ? `refusé (code ${w.lastStatus})` : `échec (${w.lastError})`}
                  </p>
                )}
                <details className="mt-3 text-xs text-slate-500">
                  <summary className="cursor-pointer font-semibold">Clé de signature (pour les développeurs)</summary>
                  <p className="mt-2 break-all rounded-lg bg-slate-50 p-3 font-mono">{w.secret}</p>
                  <p className="mt-2">
                    L&apos;en-tête <code>X-Sado-Signature</code> contient <code>sha256=</code> suivi du HMAC-SHA256 du corps de la requête, calculé avec cette clé. Un envoi raté n&apos;est pas répété.
                  </p>
                </details>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
