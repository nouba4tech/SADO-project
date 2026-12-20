"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { clientInfo } from "@/lib/client-info";
import { formValues, phoneSchema } from "@/lib/forms";
import { completeOrder, createOrder } from "@/lib/orders";
import { canManageStore } from "@/lib/auth";
import { startPayment } from "@/lib/gateway";
import { isCountry } from "@/lib/countries";
import { getRates } from "@/lib/fx";
import { CARD, canPayWithTestMoney, cardEnabled, methodsFor, mobilePhone, paymentMode } from "@/lib/payments";
import { prisma } from "@/lib/prisma";
import { findPromotion } from "@/lib/promotions";
import { TOO_MANY, allow } from "@/lib/rate-limit";
import { SOURCE_COOKIE } from "@/lib/visits";

export type CheckoutState = {
  error?: string;
  fieldErrors?: Record<string, string>;
  values?: Record<string, string>;
};

const MAX_AMOUNT = 50_000_000;

const customerSchema = z.object({
  firstName: z.string().trim().min(1, "Indiquez votre prénom.").max(60),
  lastName: z.string().trim().min(1, "Indiquez votre nom.").max(60),
  email: z.string().trim().toLowerCase().email("Adresse e-mail invalide.").max(160),
  phone: phoneSchema,
});

// Bouton « Appliquer » du code promo : calcule la réduction à afficher.
export async function checkPromoCode(productId: string, code: string): Promise<{ error?: string; code?: string; discount?: number }> {
  const product = await prisma.product.findFirst({
    where: { id: String(productId), status: "PUBLISHED", store: { suspendedAt: null } },
    select: { id: true, storeId: true, pricingType: true, price: true },
  });
  if (!product) return { error: "Ce produit n'est plus disponible." };
  // Empêche de deviner les codes promo à la chaîne.
  if (!(await allow("promo", (await clientInfo()).ip, 30, 10 * 60))) return { error: TOO_MANY };
  const result = await findPromotion(product, String(code).slice(0, 40));
  return result.promo ? { code: result.promo.code, discount: result.discount } : { error: result.error };
}

export async function startCheckout(productId: string, _: CheckoutState, formData: FormData): Promise<CheckoutState> {
  const product = await prisma.product.findFirst({
    where: { id: String(productId), status: "PUBLISHED", store: { suspendedAt: null } },
    select: { id: true, name: true, storeId: true, pricingType: true, price: true, minPrice: true },
  });
  if (!product) return { error: "Ce produit n'est plus disponible." };

  const values = formValues(formData);
  const fieldErrors: Record<string, string> = {};

  const customer = customerSchema.safeParse({
    firstName: values.firstName ?? "",
    lastName: values.lastName ?? "",
    email: values.email ?? "",
    phone: values.phone ?? "",
  });
  if (!customer.success) for (const issue of customer.error.issues) fieldErrors[String(issue.path[0])] ??= issue.message;

  // Montant : fixé par le vendeur, sauf en prix libre.
  let amount = product.pricingType === "FREE" ? 0 : product.price;
  if (product.pricingType === "PAY_WHAT_YOU_WANT") {
    const raw = (values.amount ?? "").replace(/[\s  .]/g, "");
    const min = product.minPrice ?? 0;
    if (!/^\d+$/.test(raw)) fieldErrors.amount = "Indiquez un montant en FCFA.";
    else {
      amount = Number(raw);
      if (amount > MAX_AMOUNT) fieldErrors.amount = "Montant trop élevé.";
      else if (amount < min) fieldErrors.amount = `Le minimum est de ${min} FCFA.`;
      else if (amount > 0 && amount < 100) fieldErrors.amount = "Le paiement minimum est de 100 FCFA (ou 0 si c'est gratuit).";
    }
  }

  // Code promo : toujours recalculé ici, jamais repris du navigateur.
  let discount = 0;
  let promotionId: string | null = null;
  if (values.promoCode?.trim() && product.pricingType === "FIXED") {
    const result = await findPromotion(product, values.promoCode.slice(0, 40));
    if (result.promo) {
      discount = result.discount;
      promotionId = result.promo.id;
    } else fieldErrors.promoCode = result.error;
  }
  const due = amount - discount;

  const country = values.country ?? "";
  if (!isCountry(country)) fieldErrors.country = "Choisissez votre pays.";
  const methods = due > 0 ? methodsFor(country, await getRates(), cardEnabled()) : [];
  const method = methods.find((m) => m.id === values.paymentMethod);
  if (due > 0 && !method && !fieldErrors.country) {
    fieldErrors.paymentMethod = methods.length ? "Choisissez un moyen de paiement." : "Le paiement depuis ce pays n'est pas encore disponible.";
  }
  if (method && method.id !== CARD && customer.success) {
    const phone = mobilePhone(country, customer.data.phone);
    if (phone) customer.data.phone = `+${phone}`;
    else fieldErrors.phone = "Ce numéro ne correspond pas au pays choisi.";
  }

  if (!customer.success || Object.keys(fieldErrors).length > 0) return { fieldErrors, values };

  // Large par connexion (beaucoup de clients partagent la même adresse chez un opérateur mobile), stricte par client.
  const permitted = await Promise.all([
    allow("checkout-ip", (await clientInfo()).ip, 120, 10 * 60),
    allow("checkout", customer.data.email, 12, 60 * 60),
  ]);
  if (permitted.includes(false)) return { error: TOO_MANY, values };

  const source = values.source?.slice(0, 60) || (await cookies()).get(SOURCE_COOKIE)?.value.slice(0, 60) || null;
  const order = await createOrder({
    storeId: product.storeId,
    product,
    amount,
    discount,
    promotionId,
    customer: { ...customer.data, country },
    paymentProvider: due > 0 ? method!.id : null,
    source,
  });

  // Produit gratuit : pas de paiement, accès immédiat.
  if (due === 0) {
    await completeOrder(order.id, null);
    redirect(`/access/${order.accessToken}`);
  }
  // Demande de paiement envoyée tout de suite sur le téléphone du client. En cas de
  // numéro refusé, la page de paiement affiche l'erreur et permet de le corriger.
  const mode = paymentMode();
  if (mode === "live" || (mode === "sandbox" && canPayWithTestMoney(await canManageStore(product.storeId)))) {
    const { url } = await startPayment(order.id, { provider: method!.id, phone: customer.data.phone, country });
    if (url) redirect(url); // page sécurisée de paiement par carte
  }
  redirect(`/pay/${order.accessToken}`);
}
