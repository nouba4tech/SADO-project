"use server";

import type { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { notifyAdmins } from "@/lib/admins";
import { appUrl } from "@/lib/app-url";
import { z } from "zod";
import { requireStoreOwner, requireUser } from "@/lib/auth";
import { deleteBlobs, isLogoUrl } from "@/lib/blob";
import { formValues } from "@/lib/forms";
import { slugify } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { TEMPLATES } from "@/lib/storefront";

export type StoreFormState = {
  error?: string;
  success?: string;
  fieldErrors?: Record<string, string>;
  // Valeurs saisies, renvoyées en cas d'erreur (React vide le formulaire après l'envoi).
  values?: Record<string, string>;
};

const RESERVED_SLUGS = new Set(["admin", "api", "dashboard", "login", "register", "sado", "support", "aide", "www"]);
const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

function issuesToFields(error: z.ZodError) {
  const out: Record<string, string> = {};
  for (const issue of error.issues) out[String(issue.path[0])] ??= issue.message;
  return out;
}

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `${max} caractères maximum.`)
    .transform((v) => v || null);

// "facebook.com/maboutique" -> "https://facebook.com/maboutique"
const socialLink = z
  .string()
  .trim()
  .max(200, "200 caractères maximum.")
  .transform((v) => (!v ? null : /^https?:\/\//i.test(v) ? v : `https://${v}`))
  .refine((v) => v === null || /^https?:\/\/[^\s/]+\.[^\s]+$/i.test(v), "Collez le lien complet de votre page (https://...).");

const storeName = z.string().trim().min(2, "Donnez un nom à votre boutique.").max(60);
const storeSlug = z
  .string()
  .trim()
  .transform((v) => slugify(v))
  .pipe(z.string().min(3, "3 caractères minimum (lettres, chiffres, tirets)."));

const createSchema = z.object({ name: storeName, slug: storeSlug });

// Une adresse abandonnée par une autre boutique reste réservée : ses anciens liens y mènent.
async function slugProblem(slug: string, storeId?: string) {
  if (RESERVED_SLUGS.has(slug)) return "Cette adresse est réservée, choisissez-en une autre.";
  const taken = await prisma.store.count({
    where: { OR: [{ slug }, { oldSlugs: { has: slug } }], ...(storeId ? { NOT: { id: storeId } } : {}) },
  });
  return taken ? "Cette adresse est déjà prise, choisissez-en une autre." : null;
}

export async function createStore(_: StoreFormState, formData: FormData): Promise<StoreFormState> {
  const user = await requireUser();
  const parsed = createSchema.safeParse({
    name: formData.get("name") ?? "",
    slug: formData.get("slug") || formData.get("name") || "",
  });
  if (!parsed.success) return { fieldErrors: issuesToFields(parsed.error) };

  const { slug } = parsed.data;
  const problem = await slugProblem(slug);
  if (problem) return { fieldErrors: { slug: problem } };

  const store = await prisma.store.create({
    data: { name: parsed.data.name, slug, contactEmail: user.email, ownerId: user.id },
  });
  after(() =>
    notifyAdmins({
      subject: `Nouvelle boutique : ${store.name}`,
      heading: "Une boutique vient d'être créée",
      lines: [`${store.name} par ${user.name} (${user.email}).`],
      action: { label: "Voir les boutiques", url: `${appUrl()}/admin/stores` },
    }),
  );
  redirect(`/dashboard/${store.id}`);
}

// ---------- Paramètres (un formulaire par onglet) ----------

const generalSchema = z.object({
  name: storeName,
  description: optionalText(500),
  contactEmail: z
    .string()
    .trim()
    .transform((v) => v || null)
    .pipe(z.string().email("Adresse e-mail invalide.").nullable()),
  contactPhone: optionalText(30),
  whatsapp: optionalText(30),
  facebook: socialLink,
  instagram: socialLink,
  tiktok: socialLink,
  linkedin: socialLink,
  showReviews: z.boolean(),
  recoveryEmails: z.boolean(),
});

async function saveStore(storeId: string, slug: string, data: Prisma.StoreUpdateInput, success = "Modifications enregistrées."): Promise<StoreFormState> {
  await prisma.store.update({ where: { id: storeId }, data });
  revalidatePath(`/dashboard/${storeId}`, "layout");
  revalidatePath(`/s/${slug}`, "layout");
  return { success };
}

export async function updateStoreGeneral(storeId: string, _: StoreFormState, formData: FormData): Promise<StoreFormState> {
  const { store } = await requireStoreOwner(storeId);
  const text = (key: string) => String(formData.get(key) ?? "");
  const parsed = generalSchema.safeParse({
    name: text("name"),
    description: text("description"),
    contactEmail: text("contactEmail"),
    contactPhone: text("contactPhone"),
    whatsapp: text("whatsapp"),
    facebook: text("facebook"),
    instagram: text("instagram"),
    tiktok: text("tiktok"),
    linkedin: text("linkedin"),
    showReviews: formData.get("showReviews") === "on",
    recoveryEmails: formData.get("recoveryEmails") === "on",
  });
  if (!parsed.success) return { fieldErrors: issuesToFields(parsed.error), values: formValues(formData) };
  return saveStore(storeId, store.slug, parsed.data);
}

const lookSchema = z.object({
  color: z.string().regex(HEX_COLOR, "Couleur invalide."),
  template: z.enum(TEMPLATES.map((t) => t.id), "Choisissez un modèle."),
});

export async function updateStoreLook(storeId: string, _: StoreFormState, formData: FormData): Promise<StoreFormState> {
  const { store } = await requireStoreOwner(storeId);
  const parsed = lookSchema.safeParse({ color: formData.get("color"), template: formData.get("template") });
  if (!parsed.success) return { error: parsed.error.issues[0]!.message };
  return saveStore(storeId, store.slug, parsed.data);
}

export async function updateStoreAddress(storeId: string, _: StoreFormState, formData: FormData): Promise<StoreFormState> {
  const { store } = await requireStoreOwner(storeId);
  const values = formValues(formData);
  const parsed = storeSlug.safeParse(values.slug ?? "");
  if (!parsed.success) return { values, fieldErrors: { slug: parsed.error.issues[0]!.message } };
  const slug = parsed.data;
  if (slug === store.slug) return { success: "C'est déjà votre adresse." };
  const problem = await slugProblem(slug, storeId);
  if (problem) return { values, fieldErrors: { slug: problem } };
  const oldSlugs = [store.slug, ...store.oldSlugs.filter((s) => s !== slug && s !== store.slug)];
  if (oldSlugs.length > 5) return { values, error: "Vous avez déjà changé d'adresse 5 fois : contactez l'équipe SaDo." };
  return saveStore(storeId, store.slug, { slug, oldSlugs }, "Nouvelle adresse enregistrée. Vos anciens liens fonctionnent toujours.");
}

const pixelId = (pattern: RegExp, message: string) =>
  z
    .string()
    .trim()
    .transform((v) => v.toUpperCase() || null)
    .refine((v) => v === null || pattern.test(v), message);

const pixelsSchema = z.object({
  facebookPixel: pixelId(/^\d{10,20}$/, "Un identifiant Meta contient uniquement des chiffres (15 ou 16)."),
  googleAnalytics: pixelId(/^G-[A-Z0-9]{4,20}$/, "Un identifiant Google Analytics commence par « G- »."),
  tiktokPixel: pixelId(/^[A-Z0-9]{15,30}$/, "Un identifiant TikTok contient environ 20 lettres et chiffres."),
});

export async function updateStorePixels(storeId: string, _: StoreFormState, formData: FormData): Promise<StoreFormState> {
  const { store } = await requireStoreOwner(storeId);
  const values = formValues(formData);
  const parsed = pixelsSchema.safeParse({
    facebookPixel: values.facebookPixel ?? "",
    googleAnalytics: values.googleAnalytics ?? "",
    tiktokPixel: values.tiktokPixel ?? "",
  });
  if (!parsed.success) return { values, fieldErrors: issuesToFields(parsed.error) };
  return saveStore(storeId, store.slug, parsed.data);
}

export async function setStoreLogo(storeId: string, url: string | null): Promise<{ error?: string }> {
  const { store } = await requireStoreOwner(storeId);
  if (url !== null && !isLogoUrl(url, storeId)) return { error: "Image refusée." };
  await prisma.store.update({ where: { id: storeId }, data: { logoUrl: url } });
  if (store.logoUrl !== url) await deleteBlobs([store.logoUrl]);
  revalidatePath(`/dashboard/${storeId}`, "layout");
  revalidatePath(`/s/${store.slug}`, "layout");
  return {};
}
