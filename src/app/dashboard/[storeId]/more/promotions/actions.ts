"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireStore } from "@/lib/auth";
import { formValues, issuesToFields, parseAmount, type FormState } from "@/lib/forms";
import { prisma } from "@/lib/prisma";
import { normalizeCode } from "@/lib/promotions";

// "2026-12-31" : la date de fin est incluse, à l'heure du Tchad (UTC+1).
const day = (time: string) =>
  z.string().refine((v) => v === "" || (/^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v))), "Date invalide.").transform((v) => (v ? new Date(`${v}T${time}+01:00`) : null));

const schema = z
  .object({
    code: z.string().transform(normalizeCode).pipe(z.string().regex(/^[A-Z0-9_-]{3,20}$/, "3 à 20 lettres ou chiffres, sans accent.")),
    type: z.enum(["PERCENT", "FIXED"]),
    value: z.number("Indiquez un nombre entier.").int().min(1, "Indiquez une réduction."),
    maxUses: z.number("Indiquez un nombre entier.").int().min(1, "1 minimum.").nullable(),
    startsAt: day("00:00:00"),
    endsAt: day("23:59:59"),
    productId: z.string().transform((v) => v || null),
  })
  .refine((v) => v.type !== "PERCENT" || v.value <= 100, { path: ["value"], message: "100 % maximum." })
  .refine((v) => !v.startsAt || !v.endsAt || v.startsAt < v.endsAt, { path: ["endsAt"], message: "La fin doit être après le début." });

export async function createPromotion(storeId: string, _: FormState, formData: FormData): Promise<FormState> {
  await requireStore(storeId);
  const values = formValues(formData);
  const parsed = schema.safeParse({
    code: values.code ?? "",
    type: values.type,
    value: parseAmount(values.value),
    maxUses: values.maxUses?.trim() ? parseAmount(values.maxUses) : null,
    startsAt: values.startsAt ?? "",
    endsAt: values.endsAt ?? "",
    productId: values.productId ?? "",
  });
  if (!parsed.success) return { values, fieldErrors: issuesToFields(parsed.error) };
  const { data } = parsed;

  if (data.productId && !(await prisma.product.count({ where: { id: data.productId, storeId } }))) {
    return { values, fieldErrors: { productId: "Produit introuvable." } };
  }
  if (await prisma.promotion.findUnique({ where: { storeId_code: { storeId, code: data.code } } })) {
    return { values, fieldErrors: { code: "Ce code existe déjà." } };
  }
  await prisma.promotion.create({ data: { storeId, name: data.code, ...data } });
  revalidatePath(`/dashboard/${storeId}/more/promotions`);
  return { success: `Code ${data.code} créé.` };
}

export async function togglePromotion(storeId: string, id: string, active: boolean) {
  await requireStore(storeId);
  await prisma.promotion.updateMany({ where: { id, storeId }, data: { active } });
  revalidatePath(`/dashboard/${storeId}/more/promotions`);
}

export async function deletePromotion(storeId: string, id: string) {
  await requireStore(storeId);
  await prisma.promotion.deleteMany({ where: { id, storeId } });
  revalidatePath(`/dashboard/${storeId}/more/promotions`);
}
