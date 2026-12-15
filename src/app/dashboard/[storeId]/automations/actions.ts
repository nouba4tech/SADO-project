"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireStore } from "@/lib/auth";
import { TOO_MANY, allow } from "@/lib/rate-limit";
import { formValues, issuesToFields, type FormState } from "@/lib/forms";
import { prisma } from "@/lib/prisma";
import { WEBHOOK_EVENTS } from "@/lib/webhook-events";
import { deliverWebhook, webhookUrlProblem } from "@/lib/webhooks";

const schema = z.object({
  name: z.string().trim().min(2, "Donnez un nom à ce webhook.").max(60, "60 caractères maximum."),
  url: z
    .string()
    .trim()
    .max(500, "Adresse trop longue.")
    .superRefine((v, ctx) => {
      const problem = webhookUrlProblem(v);
      if (problem) ctx.addIssue({ code: "custom", message: problem });
    }),
  event: z.enum(WEBHOOK_EVENTS.map((e) => e.id), "Choisissez un événement."),
  productId: z.string().transform((v) => v || null),
});

export async function createWebhook(storeId: string, _: FormState, formData: FormData): Promise<FormState> {
  await requireStore(storeId);
  const values = formValues(formData);
  const parsed = schema.safeParse({ name: values.name ?? "", url: values.url ?? "", event: values.event, productId: values.productId ?? "" });
  if (!parsed.success) return { values, fieldErrors: issuesToFields(parsed.error) };
  const { productId } = parsed.data;
  if (productId && !(await prisma.product.count({ where: { id: productId, storeId } }))) {
    return { values, error: "Produit introuvable." };
  }
  if ((await prisma.webhook.count({ where: { storeId } })) >= 10) return { values, error: "10 webhooks maximum par boutique." };

  await prisma.webhook.create({ data: { storeId, ...parsed.data, secret: `whsec_${randomBytes(24).toString("hex")}` } });
  revalidatePath(`/dashboard/${storeId}/automations`);
  return { success: "Webhook créé. Envoyez un test pour vérifier qu'il répond." };
}

export async function toggleWebhook(storeId: string, id: string, active: boolean) {
  await requireStore(storeId);
  await prisma.webhook.updateMany({ where: { id, storeId }, data: { active } });
  revalidatePath(`/dashboard/${storeId}/automations`);
}

export async function deleteWebhook(storeId: string, id: string) {
  await requireStore(storeId);
  await prisma.webhook.deleteMany({ where: { id, storeId } });
  revalidatePath(`/dashboard/${storeId}/automations`);
}

export async function testWebhook(storeId: string, id: string) {
  await requireStore(storeId);
  const webhook = await prisma.webhook.findFirst({ where: { id, storeId } });
  if (!webhook) return { error: "Webhook introuvable." };
  if (!(await allow("webhook-test", storeId, 20, 10 * 60))) return { error: TOO_MANY };
  const result = await deliverWebhook(webhook, "test", { message: "Ceci est un test envoyé depuis SADO." });
  revalidatePath(`/dashboard/${storeId}/automations`);
  if (result.ok) return { success: `Reçu (code ${result.status}).` };
  return { error: result.status ? `Votre serveur a répondu avec le code ${result.status}.` : "Adresse injoignable." };
}
