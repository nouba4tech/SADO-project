"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireStore } from "@/lib/auth";
import { deleteBlobs, isBlobUrl } from "@/lib/blob";
import { slugify } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { UPLOAD_RULES } from "@/lib/uploads";

export type ProductFormState = {
  error?: string;
  success?: string;
  fieldErrors?: Record<string, string>;
  // Valeurs saisies, renvoyées en cas d'erreur (React vide le formulaire après l'envoi).
  values?: Record<string, string>;
};

function formValues(formData: FormData) {
  const out: Record<string, string> = {};
  for (const [key, value] of formData) if (typeof value === "string" && !key.startsWith("$")) out[key] = value;
  return out;
}

export type ActionResult = { error?: string };

const MAX_PRICE = 50_000_000;

function issuesToFields(error: z.ZodError) {
  const out: Record<string, string> = {};
  for (const issue of error.issues) out[String(issue.path[0])] ??= issue.message;
  return out;
}

// "15 000" ou "15000" -> 15000 ; vide -> null
const amount = z
  .string()
  .trim()
  .transform((v) => v.replace(/[\s  .]/g, ""))
  .refine((v) => v === "" || /^\d+$/.test(v), "Montant invalide (chiffres uniquement).")
  .transform((v) => (v === "" ? null : Number(v)))
  .refine((v) => v === null || v <= MAX_PRICE, "Montant trop élevé.");

const pricingSchema = z
  .object({
    pricingType: z.enum(["FIXED", "FREE", "PAY_WHAT_YOU_WANT"]),
    price: amount,
    comparePrice: amount,
    minPrice: amount,
  })
  .transform((v, ctx) => {
    if (v.pricingType === "FREE") return { pricingType: v.pricingType, price: 0, comparePrice: null, minPrice: null };

    if (v.pricingType === "FIXED") {
      if (!v.price || v.price < 100) {
        ctx.addIssue({ code: "custom", path: ["price"], message: "Le prix doit être d'au moins 100 FCFA." });
        return z.NEVER;
      }
      if (v.comparePrice !== null && v.comparePrice <= v.price) {
        ctx.addIssue({ code: "custom", path: ["comparePrice"], message: "L'ancien prix doit être supérieur au prix de vente." });
        return z.NEVER;
      }
      return { pricingType: v.pricingType, price: v.price, comparePrice: v.comparePrice, minPrice: null };
    }

    // Prix libre : le client choisit, au moins le minimum (0 = libre total).
    const minPrice = v.minPrice ?? 0;
    const price = v.price ?? minPrice;
    if (minPrice > 0 && minPrice < 100) {
      ctx.addIssue({ code: "custom", path: ["minPrice"], message: "Le minimum doit être 0 ou au moins 100 FCFA." });
      return z.NEVER;
    }
    if (price < minPrice) {
      ctx.addIssue({ code: "custom", path: ["price"], message: "Le prix suggéré doit être supérieur ou égal au minimum." });
      return z.NEVER;
    }
    return { pricingType: v.pricingType, price, comparePrice: null, minPrice };
  });

function pricingInput(formData: FormData) {
  return {
    pricingType: String(formData.get("pricingType") ?? "FIXED"),
    price: String(formData.get("price") ?? ""),
    comparePrice: String(formData.get("comparePrice") ?? ""),
    minPrice: String(formData.get("minPrice") ?? ""),
  };
}

async function uniqueSlug(storeId: string, base: string, excludeId?: string) {
  const root = base || "produit";
  for (let i = 1; i < 50; i++) {
    const candidate = i === 1 ? root : `${root.slice(0, 44)}-${i}`;
    const taken = await prisma.product.findFirst({
      where: { storeId, slug: candidate, ...(excludeId ? { NOT: { id: excludeId } } : {}) },
      select: { id: true },
    });
    if (!taken) return candidate;
  }
  return `${root.slice(0, 40)}-${Date.now().toString(36)}`;
}

async function requireProduct(storeId: string, productId: string) {
  await requireStore(storeId);
  const product = await prisma.product.findFirst({ where: { id: productId, storeId } });
  if (!product) throw new Error("Produit introuvable.");
  return product;
}

function refresh(storeId: string, productId?: string) {
  revalidatePath(`/dashboard/${storeId}/products`);
  if (productId) revalidatePath(`/dashboard/${storeId}/products/${productId}`);
  revalidatePath(`/dashboard/${storeId}`);
}

// ---------- Création ----------

const createSchema = z.object({
  name: z.string().trim().min(2, "Donnez un nom à votre produit.").max(120, "120 caractères maximum."),
  type: z.enum(["DIGITAL", "SERVICE"]),
});

export async function createProduct(storeId: string, _: ProductFormState, formData: FormData): Promise<ProductFormState> {
  await requireStore(storeId);
  const base = createSchema.safeParse({ name: formData.get("name") ?? "", type: formData.get("type") ?? "DIGITAL" });
  const pricing = pricingSchema.safeParse(pricingInput(formData));
  if (!base.success || !pricing.success) {
    return {
      values: formValues(formData),
      fieldErrors: {
        ...(base.success ? {} : issuesToFields(base.error)),
        ...(pricing.success ? {} : issuesToFields(pricing.error)),
      },
    };
  }

  const product = await prisma.product.create({
    data: {
      storeId,
      name: base.data.name,
      type: base.data.type,
      slug: await uniqueSlug(storeId, slugify(base.data.name)),
      ...pricing.data,
      ctaLabel: base.data.type === "SERVICE" ? "Réserver" : "Acheter",
    },
  });
  refresh(storeId);
  redirect(`/dashboard/${storeId}/products/${product.id}?tab=media&created=1`);
}

// ---------- Informations générales et prix ----------

const generalSchema = z.object({
  name: z.string().trim().min(2, "Donnez un nom à votre produit.").max(120, "120 caractères maximum."),
  slug: z
    .string()
    .trim()
    .transform((v) => slugify(v))
    .pipe(z.string().min(2, "2 caractères minimum (lettres, chiffres, tirets).")),
  description: z.string().max(10_000, "10 000 caractères maximum."),
  type: z.enum(["DIGITAL", "SERVICE"]),
  ctaLabel: z.string().trim().min(2, "Texte du bouton trop court.").max(30, "30 caractères maximum."),
});

export async function updateProductGeneral(
  storeId: string,
  productId: string,
  _: ProductFormState,
  formData: FormData,
): Promise<ProductFormState> {
  await requireProduct(storeId, productId);
  const text = (key: string) => String(formData.get(key) ?? "");
  const general = generalSchema.safeParse({
    name: text("name"),
    slug: text("slug") || text("name"),
    description: text("description"),
    type: text("type"),
    ctaLabel: text("ctaLabel"),
  });
  const pricing = pricingSchema.safeParse(pricingInput(formData));
  if (!general.success || !pricing.success) {
    return {
      values: formValues(formData),
      fieldErrors: {
        ...(general.success ? {} : issuesToFields(general.error)),
        ...(pricing.success ? {} : issuesToFields(pricing.error)),
      },
    };
  }

  const clash = await prisma.product.findFirst({
    where: { storeId, slug: general.data.slug, NOT: { id: productId } },
    select: { id: true },
  });
  if (clash) return { values: formValues(formData), fieldErrors: { slug: "Un autre produit utilise déjà cette adresse." } };

  await prisma.product.update({ where: { id: productId }, data: { ...general.data, ...pricing.data } });
  refresh(storeId, productId);
  return { success: "Produit enregistré." };
}

// ---------- Après la vente ----------

const afterSaleSchema = z.discriminatedUnion("afterSaleAction", [
  z.object({
    afterSaleAction: z.literal("MESSAGE"),
    afterSaleMessage: z.string().trim().max(2000, "2 000 caractères maximum."),
  }),
  z.object({
    afterSaleAction: z.literal("REDIRECT"),
    afterSaleUrl: z.string().trim().url("Lien invalide (il doit commencer par https://).").startsWith("http", "Lien invalide."),
  }),
]);

export async function updateAfterSale(
  storeId: string,
  productId: string,
  _: ProductFormState,
  formData: FormData,
): Promise<ProductFormState> {
  await requireProduct(storeId, productId);
  const parsed = afterSaleSchema.safeParse({
    afterSaleAction: formData.get("afterSaleAction"),
    afterSaleMessage: String(formData.get("afterSaleMessage") ?? ""),
    afterSaleUrl: String(formData.get("afterSaleUrl") ?? ""),
  });
  if (!parsed.success) return { values: formValues(formData), fieldErrors: issuesToFields(parsed.error) };

  await prisma.product.update({
    where: { id: productId },
    data:
      parsed.data.afterSaleAction === "MESSAGE"
        ? { afterSaleAction: "MESSAGE", afterSaleMessage: parsed.data.afterSaleMessage || null }
        : { afterSaleAction: "REDIRECT", afterSaleUrl: parsed.data.afterSaleUrl },
  });
  refresh(storeId, productId);
  return { success: "Réglages enregistrés." };
}

// ---------- Image de couverture ----------

export async function setProductCover(storeId: string, productId: string, url: string | null): Promise<ActionResult> {
  const product = await requireProduct(storeId, productId);
  if (url !== null && !isBlobUrl(url, storeId, productId)) return { error: "Image refusée." };

  await prisma.product.update({ where: { id: productId }, data: { coverUrl: url } });
  if (product.coverUrl && product.coverUrl !== url) await deleteBlobs([product.coverUrl]);
  refresh(storeId, productId);
  return {};
}

// ---------- Fichiers à livrer ----------

const fileSchema = z.object({
  url: z.string(),
  name: z.string().trim().min(1).max(200),
  size: z.number().int().nonnegative().max(UPLOAD_RULES.file.maxBytes),
  mimeType: z.string().max(200),
});

export async function addProductFile(storeId: string, productId: string, input: z.input<typeof fileSchema>): Promise<ActionResult> {
  await requireProduct(storeId, productId);
  const parsed = fileSchema.safeParse(input);
  if (!parsed.success || !isBlobUrl(parsed.data.url, storeId, productId)) return { error: "Fichier refusé." };

  const count = await prisma.productFile.count({ where: { productId } });
  if (count >= 20) {
    await deleteBlobs([parsed.data.url]);
    return { error: "20 fichiers maximum par produit." };
  }

  await prisma.productFile.create({
    data: {
      productId,
      name: parsed.data.name,
      path: parsed.data.url,
      size: parsed.data.size,
      mimeType: parsed.data.mimeType || "application/octet-stream",
    },
  });
  refresh(storeId, productId);
  return {};
}

export async function deleteProductFile(storeId: string, productId: string, fileId: string): Promise<ActionResult> {
  const product = await requireProduct(storeId, productId);
  const file = await prisma.productFile.findFirst({ where: { id: fileId, productId } });
  if (!file) return { error: "Fichier introuvable." };

  const remaining = await prisma.productFile.count({ where: { productId } });
  if (product.status === "PUBLISHED" && product.type === "DIGITAL" && remaining <= 1 && product.afterSaleAction !== "REDIRECT") {
    return { error: "Ce produit est publié : gardez au moins un fichier, ou dépubliez-le d'abord." };
  }

  await prisma.productFile.delete({ where: { id: file.id } });
  await deleteBlobs([file.path]);
  refresh(storeId, productId);
  return {};
}

// ---------- Publication ----------

export async function setProductStatus(storeId: string, productId: string, publish: boolean): Promise<ActionResult> {
  const product = await requireProduct(storeId, productId);

  if (publish) {
    if (product.pricingType === "FIXED" && product.price < 100) return { error: "Indiquez un prix d'au moins 100 FCFA avant de publier." };
    if (product.type === "DIGITAL" && product.afterSaleAction !== "REDIRECT") {
      const files = await prisma.productFile.count({ where: { productId } });
      if (files === 0) {
        return { error: "Ajoutez au moins un fichier à livrer (onglet Fichiers), ou un lien d'accès dans « Après la vente »." };
      }
    }
  }

  await prisma.product.update({ where: { id: productId }, data: { status: publish ? "PUBLISHED" : "DRAFT" } });
  refresh(storeId, productId);
  const store = await prisma.store.findUnique({ where: { id: storeId }, select: { slug: true } });
  if (store) revalidatePath(`/s/${store.slug}`, "layout");
  return {};
}

// ---------- Duplication et suppression ----------

export async function duplicateProduct(storeId: string, productId: string): Promise<ActionResult> {
  const product = await requireProduct(storeId, productId);
  const copy = await prisma.product.create({
    data: {
      storeId,
      name: `${product.name} (copie)`.slice(0, 120),
      slug: await uniqueSlug(storeId, product.slug),
      type: product.type,
      status: "DRAFT",
      pricingType: product.pricingType,
      price: product.price,
      comparePrice: product.comparePrice,
      minPrice: product.minPrice,
      description: product.description,
      afterSaleAction: product.afterSaleAction,
      afterSaleMessage: product.afterSaleMessage,
      afterSaleUrl: product.afterSaleUrl,
      ctaLabel: product.ctaLabel,
      // L'image et les fichiers ne sont pas copiés : chaque produit gère les siens.
    },
  });
  refresh(storeId);
  redirect(`/dashboard/${storeId}/products/${copy.id}`);
}

export async function deleteProduct(storeId: string, productId: string): Promise<ActionResult> {
  const product = await requireProduct(storeId, productId);
  const sales = await prisma.orderItem.count({ where: { productId } });
  if (sales > 0) return { error: "Ce produit a déjà des ventes : dépubliez-le plutôt que de le supprimer." };

  const files = await prisma.productFile.findMany({ where: { productId }, select: { path: true } });
  await prisma.product.delete({ where: { id: productId } });
  await deleteBlobs([product.coverUrl, ...files.map((f) => f.path)]);
  refresh(storeId);
  redirect(`/dashboard/${storeId}/products`);
}
