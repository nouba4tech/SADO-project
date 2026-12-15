"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireStoreOwner, requireUser } from "@/lib/auth";
import { deleteBlobs, isLogoUrl } from "@/lib/blob";
import { slugify } from "@/lib/format";
import { prisma } from "@/lib/prisma";

export type StoreFormState = {
  error?: string;
  success?: string;
  fieldErrors?: Record<string, string>;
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

const createSchema = z.object({
  name: z.string().trim().min(2, "Donnez un nom à votre boutique.").max(60),
  slug: z
    .string()
    .trim()
    .transform((v) => slugify(v))
    .pipe(z.string().min(3, "3 caractères minimum (lettres, chiffres, tirets).")),
  description: optionalText(500),
  whatsapp: optionalText(30),
});

export async function createStore(_: StoreFormState, formData: FormData): Promise<StoreFormState> {
  const user = await requireUser();
  const parsed = createSchema.safeParse({
    name: formData.get("name") ?? "",
    slug: formData.get("slug") || formData.get("name") || "",
    description: formData.get("description") ?? "",
    whatsapp: formData.get("whatsapp") ?? "",
  });
  if (!parsed.success) return { fieldErrors: issuesToFields(parsed.error) };

  const { slug } = parsed.data;
  if (RESERVED_SLUGS.has(slug)) return { fieldErrors: { slug: "Cette adresse est réservée, choisissez-en une autre." } };
  if (await prisma.store.findUnique({ where: { slug } })) {
    return { fieldErrors: { slug: "Cette adresse est déjà prise, choisissez-en une autre." } };
  }

  const store = await prisma.store.create({
    data: {
      name: parsed.data.name,
      slug,
      description: parsed.data.description,
      whatsapp: parsed.data.whatsapp,
      contactEmail: user.email,
      ownerId: user.id,
    },
  });
  redirect(`/dashboard/${store.id}`);
}

const settingsSchema = z.object({
  name: z.string().trim().min(2, "Donnez un nom à votre boutique.").max(60),
  description: optionalText(500),
  color: z.string().regex(HEX_COLOR, "Couleur invalide."),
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

export async function updateStoreSettings(
  storeId: string,
  _: StoreFormState,
  formData: FormData,
): Promise<StoreFormState> {
  await requireStoreOwner(storeId);
  const text = (key: string) => String(formData.get(key) ?? "");
  const parsed = settingsSchema.safeParse({
    name: text("name"),
    description: text("description"),
    color: text("color"),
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
  if (!parsed.success) return { fieldErrors: issuesToFields(parsed.error) };

  await prisma.store.update({ where: { id: storeId }, data: parsed.data });
  revalidatePath(`/dashboard/${storeId}`, "layout");
  return { success: "Modifications enregistrées." };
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
