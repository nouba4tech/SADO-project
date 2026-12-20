"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { encode } from "uqr";
import { z } from "zod";
import { requireFreshAuth, requireUser } from "@/lib/auth";
import { checkCode, sendCode } from "@/lib/auth-codes";
import { getBalance } from "@/lib/balance";
import { deleteBlobs } from "@/lib/blob";
import { encrypt } from "@/lib/crypto";
import type { FormState } from "@/lib/forms";
import { paymentsAreLive } from "@/lib/payments";
import { prisma } from "@/lib/prisma";
import { TOO_MANY, allow } from "@/lib/rate-limit";
import { logSecurity } from "@/lib/security-events";
import { deleteSession, revokeSessions } from "@/lib/session";
import { newTotpSecret, totpUri } from "@/lib/totp";
import { checkTotp, newRecoveryCodes } from "@/lib/two-factor";

const ACCOUNT = "/dashboard/account";

export type TwoFactorSetup = { error?: string; secret?: string; qr?: { size: number; path: string } };
export type RecoveryState = FormState & { codes?: string[] };

// ---------- Double authentification ----------

export async function startAppSetup(): Promise<TwoFactorSetup> {
  const { user } = await requireFreshAuth(ACCOUNT);
  if (user.twoFactor) return { error: "Désactivez d'abord la double authentification actuelle." };
  const secret = newTotpSecret();
  await prisma.user.update({ where: { id: user.id }, data: { totpSecret: encrypt(secret), totpLastStep: null } });
  const { size, data } = encode(totpUri(secret, user.email));
  const path = data.flatMap((row, y) => row.flatMap((dark, x) => (dark ? [`M${x} ${y}h1v1h-1z`] : []))).join("");
  return { secret, qr: { size, path } };
}

export async function startEmailSetup(): Promise<FormState> {
  const { user } = await requireFreshAuth(ACCOUNT);
  if (user.twoFactor) return { error: "Désactivez d'abord la double authentification actuelle." };
  const error = await sendCode(user.id, "TWO_FACTOR", user.email);
  return error ? { error } : { success: "Code envoyé." };
}

export async function enableTwoFactor(method: "APP" | "EMAIL", _: RecoveryState, formData: FormData): Promise<RecoveryState> {
  const { user, sessionId } = await requireFreshAuth(ACCOUNT);
  if (user.twoFactor) return { error: "La double authentification est déjà active." };
  if (!(await allow("2fa", user.id, 10, 15 * 60))) return { error: TOO_MANY };
  const code = String(formData.get("code") ?? "").replace(/\s/g, "");
  if (method === "APP") {
    const { totpSecret } = await prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { totpSecret: true } });
    if (!(await checkTotp(user.id, totpSecret, code))) return { fieldErrors: { code: "Code incorrect. Vérifiez que l'heure de votre téléphone est automatique." } };
  } else if ((await checkCode(user.id, "TWO_FACTOR", code)) !== user.email) {
    return { fieldErrors: { code: "Code incorrect ou expiré." } };
  }
  const { codes, hashes } = newRecoveryCodes(user.id);
  await prisma.user.update({
    where: { id: user.id },
    data: { twoFactor: method === "APP" ? "APP" : "EMAIL", recoveryCodes: hashes, ...(method === "APP" ? {} : { totpSecret: null, emailVerifiedAt: new Date() }) },
  });
  await revokeSessions(user.id, sessionId);
  await logSecurity(user, "TWO_FACTOR_ENABLED", method === "APP" ? "Par application" : "Par e-mail");
  revalidatePath("/dashboard", "layout");
  return { codes };
}

export async function disableTwoFactor(): Promise<FormState> {
  const { user } = await requireFreshAuth(ACCOUNT);
  await prisma.user.update({ where: { id: user.id }, data: { twoFactor: null, totpSecret: null, totpLastStep: null, recoveryCodes: [] } });
  await logSecurity(user, "TWO_FACTOR_DISABLED");
  revalidatePath("/dashboard", "layout");
  return {};
}

export async function renewRecoveryCodes(): Promise<RecoveryState> {
  const { user } = await requireFreshAuth(ACCOUNT);
  if (!user.twoFactor) return { error: "Activez d'abord la double authentification." };
  const { codes, hashes } = newRecoveryCodes(user.id);
  await prisma.user.update({ where: { id: user.id }, data: { recoveryCodes: hashes } });
  await logSecurity(user, "RECOVERY_RENEWED");
  revalidatePath("/dashboard", "layout");
  return { codes };
}

// ---------- Appareils ----------

export async function closeSession(id: string) {
  const user = await requireUser();
  const { count } = await prisma.session.deleteMany({ where: { id: String(id), userId: user.id } });
  if (count) await logSecurity(user, "SESSIONS_CLOSED");
  revalidatePath("/dashboard", "layout");
}

export async function closeOtherSessions() {
  const { user, sessionId } = await requireFreshAuth(ACCOUNT);
  await revokeSessions(user.id, sessionId);
  await logSecurity(user, "SESSIONS_CLOSED");
  revalidatePath("/dashboard", "layout");
}

// ---------- Adresse e-mail ----------

export async function requestEmailChange(_: FormState, formData: FormData): Promise<FormState> {
  const { user } = await requireFreshAuth(ACCOUNT);
  const raw = String(formData.get("email") ?? "");
  const values = { email: raw };
  const email = z.string().trim().toLowerCase().email().max(160).safeParse(raw);
  if (!email.success) return { values, fieldErrors: { email: "Adresse e-mail invalide." } };
  if (email.data === user.email) return { values, fieldErrors: { email: "C'est déjà votre adresse." } };
  if (!(await allow("email-change", user.id, 5, 60 * 60))) return { values, error: TOO_MANY };
  if (await prisma.user.count({ where: { email: email.data } })) return { values, fieldErrors: { email: "Cette adresse est déjà utilisée." } };
  const error = await sendCode(user.id, "CHANGE_EMAIL", email.data);
  return error ? { values, error } : { values: { email: email.data }, success: "Code envoyé." };
}

export async function confirmEmailChange(_: FormState, formData: FormData): Promise<FormState> {
  const { user, sessionId } = await requireFreshAuth(ACCOUNT);
  const email = await checkCode(user.id, "CHANGE_EMAIL", String(formData.get("code") ?? "").replace(/\s/g, ""));
  if (!email) return { fieldErrors: { code: "Code incorrect ou expiré." } };
  try {
    await prisma.user.update({ where: { id: user.id }, data: { email, emailVerifiedAt: new Date() } });
  } catch (error) {
    if ((error as { code?: string }).code !== "P2002") throw error;
    return { error: "Cette adresse est déjà utilisée." };
  }
  await revokeSessions(user.id, sessionId);
  // L'alerte part à l'ancienne adresse.
  await logSecurity(user, "EMAIL_CHANGED", `${user.email} remplacée par ${email}`);
  revalidatePath("/dashboard", "layout");
  return { success: "Adresse modifiée." };
}

// ---------- Suppression du compte ----------

// Les boutiques sans vente disparaissent. Celles qui ont vendu sont fermées et vidées
// de leurs coordonnées : les acheteurs gardent l'accès à ce qu'ils ont payé.
export async function deleteAccount(_: FormState, formData: FormData): Promise<FormState> {
  const { user } = await requireFreshAuth(ACCOUNT);
  if (String(formData.get("confirm") ?? "").trim().toUpperCase() !== "SUPPRIMER") return { fieldErrors: { confirm: "Écrivez SUPPRIMER pour confirmer." } };
  if (user.role === "ADMIN") return { error: "Un compte administrateur ne peut pas être supprimé ici." };

  const stores = await prisma.store.findMany({
    where: { ownerId: user.id },
    select: { id: true, name: true, logoUrl: true, products: { select: { coverUrl: true, files: { select: { path: true } } } }, _count: { select: { orders: { where: { status: "COMPLETED" } } } } },
  });
  if (paymentsAreLive()) {
    for (const store of stores) {
      const balance = await getBalance(store.id);
      if (balance.available + balance.pending + balance.withdrawing > 0) return { error: `Il reste de l'argent dans « ${store.name} ». Retirez-le d'abord.` };
    }
  }
  const empty = stores.filter((s) => s._count.orders === 0);
  const sold = stores.filter((s) => s._count.orders > 0).map((s) => s.id);
  const emptyIds = empty.map((s) => s.id);

  await prisma.$transaction(async (tx) => {
    await tx.order.deleteMany({ where: { storeId: { in: emptyIds } } });
    await tx.store.deleteMany({ where: { id: { in: emptyIds } } });
    if (sold.length === 0) {
      await tx.user.delete({ where: { id: user.id } });
      return;
    }
    const inSold = { storeId: { in: sold } };
    await tx.product.updateMany({ where: inSold, data: { status: "DRAFT" } });
    await tx.payoutMethod.deleteMany({ where: inSold });
    await tx.webhook.deleteMany({ where: inSold });
    await tx.storeMember.deleteMany({ where: { OR: [inSold, { userId: user.id }] } });
    await tx.store.updateMany({
      where: { id: { in: sold } },
      data: {
        contactEmail: null, contactPhone: null, whatsapp: null, facebook: null, instagram: null, tiktok: null, linkedin: null,
        recoveryEmails: false, suspendedAt: new Date(), suspendedReason: "Compte supprimé par le vendeur",
      },
    });
    await tx.kyc.deleteMany({ where: { userId: user.id } });
    await tx.session.deleteMany({ where: { userId: user.id } });
    await tx.authCode.deleteMany({ where: { userId: user.id } });
    await tx.securityEvent.deleteMany({ where: { userId: user.id } });
    await tx.user.update({
      where: { id: user.id },
      data: { name: "Compte supprimé", email: `supprime-${user.id}@sado.invalid`, phone: null, passwordHash: randomBytes(32).toString("hex"), twoFactor: null, totpSecret: null, recoveryCodes: [] },
    });
  });
  await deleteBlobs(empty.flatMap((s) => [s.logoUrl, ...s.products.flatMap((p) => [p.coverUrl, ...p.files.map((f) => f.path)])]));
  await deleteSession();
  redirect("/");
}
