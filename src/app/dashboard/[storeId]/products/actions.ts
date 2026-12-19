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
    salePrice: amount,
    minPrice: amount,
  })
  .transform((v, ctx) => {
    if (v.pricingType === "FREE") return { pricingType: v.pricingType, price: 0, comparePrice: null, minPrice: null };

    if (v.pricingType === "FIXED") {
      if (!v.price || v.price < 100) {
        ctx.addIssue({ code: "custom", path: ["price"], message: "Le prix doit être d'au moins 100 FCFA." });
        return z.NEVER;
      }
      // En base : "price" est toujours le prix payé, "comparePrice" le prix barré.
      if (v.salePrice === null) return { pricingType: v.pricingType, price: v.price, comparePrice: null, minPrice: null };
      if (v.salePrice < 100 || v.salePrice >= v.price) {
        const message = v.salePrice < 100 ? "Le prix réduit doit être d'au moins 100 FCFA." : "Le prix réduit doit être inférieur au prix de vente.";
        ctx.addIssue({ code: "custom", path: ["salePrice"], message });
        return z.NEVER;
      }
      return { pricingType: v.pricingType, price: v.salePrice, comparePrice: v.price, minPrice: null };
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
    salePrice: String(formData.get("salePrice") ?? ""),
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

const NOTHING_TO_DELIVER = "Le client ne recevrait rien : ajoutez un fichier à livrer, ou un lien d'accès dans « Après le paiement ».";

// Un produit digital en vente doit toujours livrer quelque chose : un fichier ou un lien.
async function deliversNothing(p: { id: string; type: string; afterSaleAction: string }) {
  return p.type === "DIGITAL" && p.afterSaleAction !== "REDIRECT" && (await prisma.productFile.count({ where: { productId: p.id } })) === 0;
}

const assistantPath = (storeId: string, productId: string, step: number) => `/dashboard/${storeId}/products/${productId}/assistant?step=${step}`;

function refresh(storeId: string, productId?: string) {
  revalidatePath(`/dashboard/${storeId}/products`);
  if (productId) revalidatePath(`/dashboard/${storeId}/products/${productId}`, "layout");
  revalidatePath(`/dashboard/${storeId}`);
}

// ---------- Étape 1 de l'assistant : le produit ----------

const productName = z.string().trim().min(2, "Donnez un nom à votre produit.").max(120, "120 caractères maximum.");
const productType = z.enum(["DIGITAL", "SERVICE"]);
const productDescription = z.string().max(10_000, "10 000 caractères maximum.");
const identitySchema = z.object({ name: productName, type: productType, description: productDescription });

// Crée le brouillon, ou met à jour celui en cours quand le vendeur revient en arrière.
// Renvoie son identifiant : le navigateur envoie ensuite l'image de couverture.
export async function saveProductIdentity(storeId: string, productId: string | null, formData: FormData): Promise<ProductFormState & { productId?: string }> {
  await requireStore(storeId);
  const parsed = identitySchema.safeParse({
    name: formData.get("name") ?? "",
    type: formData.get("type") ?? "DIGITAL",
    description: String(formData.get("description") ?? ""),
  });
  if (!parsed.success) return { fieldErrors: issuesToFields(parsed.error) };

  if (productId) {
    const product = await requireProduct(storeId, productId);
    if (product.status === "PUBLISHED") return { error: "Ce produit est déjà publié : modifiez-le depuis sa fiche." };
    await prisma.product.update({ where: { id: productId }, data: parsed.data });
    refresh(storeId, productId);
    return { productId };
  }
  const product = await prisma.product.create({
    data: {
      storeId,
      ...parsed.data,
      slug: await uniqueSlug(storeId, slugify(parsed.data.name)),
      ctaLabel: parsed.data.type === "SERVICE" ? "Réserver" : "Acheter",
    },
  });
  refresh(storeId);
  return { productId: product.id };
}

// ---------- Fiche du produit ----------

const detailsSchema = z.object({
  name: productName,
  slug: z
    .string()
    .trim()
    .transform((v) => slugify(v))
    .pipe(z.string().min(2, "2 caractères minimum (lettres, chiffres, tirets).")),
  type: productType,
  ctaLabel: z.string().trim().min(2, "Texte du bouton trop court.").max(30, "30 caractères maximum."),
});

export async function updateProductDetails(storeId: string, productId: string, _: ProductFormState, formData: FormData): Promise<ProductFormState> {
  const product = await requireProduct(storeId, productId);
  const values = formValues(formData);
  const parsed = detailsSchema.safeParse({ name: values.name ?? "", slug: values.slug || values.name || "", type: values.type, ctaLabel: values.ctaLabel ?? "" });
  if (!parsed.success) return { values, fieldErrors: issuesToFields(parsed.error) };

  const clash = await prisma.product.count({ where: { storeId, slug: parsed.data.slug, NOT: { id: productId } } });
  if (clash) return { values, fieldErrors: { slug: "Un autre produit utilise déjà cette adresse." } };
  if (product.status === "PUBLISHED" && (await deliversNothing({ ...product, type: parsed.data.type }))) return { values, error: NOTHING_TO_DELIVER };

  await prisma.product.update({ where: { id: productId }, data: parsed.data });
  refresh(storeId, productId);
  return { success: "Produit enregistré." };
}

export async function updateProductDescription(storeId: string, productId: string, _: ProductFormState, formData: FormData): Promise<ProductFormState> {
  await requireProduct(storeId, productId);
  const values = formValues(formData);
  const parsed = productDescription.safeParse(values.description ?? "");
  if (!parsed.success) return { values, fieldErrors: { description: parsed.error.issues[0]!.message } };
  await prisma.product.update({ where: { id: productId }, data: { description: parsed.data } });
  refresh(storeId, productId);
  return { success: "Description enregistrée." };
}

// assistant : après l'enregistrement, passe à l'étape suivante.
export async function updateProductPricing(storeId: string, productId: string, assistant: boolean, _: ProductFormState, formData: FormData): Promise<ProductFormState> {
  await requireProduct(storeId, productId);
  const parsed = pricingSchema.safeParse(pricingInput(formData));
  if (!parsed.success) return { values: formValues(formData), fieldErrors: issuesToFields(parsed.error) };
  await prisma.product.update({ where: { id: productId }, data: parsed.data });
  refresh(storeId, productId);
  if (assistant) redirect(assistantPath(storeId, productId, 3));
  return { success: "Prix enregistré." };
}

// Offre complémentaire affichée à l'acheteur juste après son achat.
export async function updateProductUpsell(storeId: string, productId: string, _: ProductFormState, formData: FormData): Promise<ProductFormState> {
  await requireProduct(storeId, productId);
  const upsellId = String(formData.get("upsellId") ?? "") || null;
  if (upsellId && (upsellId === productId || !(await prisma.product.count({ where: { id: upsellId, storeId } })))) return { error: "Produit introuvable." };
  await prisma.product.update({ where: { id: productId }, data: { upsellId } });
  refresh(storeId, productId);
  return { success: "Offre enregistrée." };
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
  assistant: boolean,
  _: ProductFormState,
  formData: FormData,
): Promise<ProductFormState> {
  const product = await requireProduct(storeId, productId);
  const parsed = afterSaleSchema.safeParse({
    afterSaleAction: formData.get("afterSaleAction"),
    afterSaleMessage: String(formData.get("afterSaleMessage") ?? ""),
    afterSaleUrl: String(formData.get("afterSaleUrl") ?? ""),
  });
  if (!parsed.success) return { values: formValues(formData), fieldErrors: issuesToFields(parsed.error) };

  if (product.status === "PUBLISHED" && (await deliversNothing({ ...product, ...parsed.data }))) {
    return { values: formValues(formData), error: NOTHING_TO_DELIVER };
  }

  await prisma.product.update({
    where: { id: productId },
    data:
      parsed.data.afterSaleAction === "MESSAGE"
        ? { afterSaleAction: "MESSAGE", afterSaleMessage: parsed.data.afterSaleMessage || null }
        : { afterSaleAction: "REDIRECT", afterSaleUrl: parsed.data.afterSaleUrl },
  });
  refresh(storeId, productId);
  if (assistant) redirect(assistantPath(storeId, productId, 4));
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
    if (await deliversNothing(product)) return { error: NOTHING_TO_DELIVER };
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
