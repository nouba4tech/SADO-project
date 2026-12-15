"use server";

import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import { appUrl } from "@/lib/app-url";
import { requireUser } from "@/lib/auth";
import { emailConfigured, sendEmail } from "@/lib/email";
import type { FormState } from "@/lib/forms";
import { createResetToken, verifyResetToken } from "@/lib/password-reset";
import { prisma } from "@/lib/prisma";
import { createSession } from "@/lib/session";

const passwordSchema = z.string().min(8, "8 caractères minimum.").max(128, "128 caractères maximum.");

export async function requestPasswordReset(_: FormState, formData: FormData): Promise<FormState> {
  const raw = String(formData.get("email") ?? "");
  const email = z.string().trim().toLowerCase().email().safeParse(raw);
  if (!email.success) return { values: { email: raw }, fieldErrors: { email: "Adresse e-mail invalide." } };
  if (!emailConfigured()) return { values: { email: raw }, error: "L'envoi d'e-mails n'est pas encore activé sur SADO. Contactez l'équipe SADO." };

  // Après la réponse : le temps de réponse ne révèle pas si le compte existe.
  after(async () => {
    const user = await prisma.user.findUnique({ where: { email: email.data }, select: { id: true, name: true, passwordHash: true } });
    if (!user) return;
    await sendEmail({
      to: email.data,
      subject: "Réinitialiser votre mot de passe SADO",
      heading: "Nouveau mot de passe",
      lines: [`Bonjour ${user.name},`, "Choisissez un nouveau mot de passe avec le bouton ci-dessous. Le lien est valable 1 heure.", "Vous n'avez rien demandé ? Ignorez cet e-mail."],
      action: { label: "Choisir un mot de passe", url: `${appUrl()}/reset-password?token=${encodeURIComponent(createResetToken(user))}` },
    });
  });
  return { success: "Si un compte existe avec cette adresse, un e-mail vient d'être envoyé. Pensez à regarder vos spams." };
}

export async function resetPassword(token: string, _: FormState, formData: FormData): Promise<FormState> {
  const password = passwordSchema.safeParse(String(formData.get("password") ?? ""));
  if (!password.success) return { fieldErrors: { password: password.error.issues[0]!.message } };
  const user = await verifyResetToken(String(token));
  if (!user) return { error: "Ce lien a expiré ou a déjà servi. Demandez-en un nouveau." };
  await prisma.user.update({ where: { id: user.id }, data: { passwordHash: await bcrypt.hash(password.data, 10) } });
  await createSession(user.id);
  redirect("/dashboard");
}

export async function updateName(_: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const name = z.string().trim().min(2, "Entrez votre nom complet.").max(80, "80 caractères maximum.").safeParse(String(formData.get("name") ?? ""));
  if (!name.success) return { fieldErrors: { name: name.error.issues[0]!.message } };
  await prisma.user.update({ where: { id: user.id }, data: { name: name.data } });
  return { success: "Nom enregistré." };
}

export async function changePassword(_: FormState, formData: FormData): Promise<FormState> {
  const session = await requireUser();
  const password = passwordSchema.safeParse(String(formData.get("password") ?? ""));
  if (!password.success) return { fieldErrors: { password: password.error.issues[0]!.message } };
  const user = await prisma.user.findUniqueOrThrow({ where: { id: session.id }, select: { passwordHash: true } });
  if (!(await bcrypt.compare(String(formData.get("current") ?? ""), user.passwordHash))) return { fieldErrors: { current: "Mot de passe actuel incorrect." } };
  await prisma.user.update({ where: { id: session.id }, data: { passwordHash: await bcrypt.hash(password.data, 10) } });
  return { success: "Mot de passe modifié." };
}
