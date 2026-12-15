"use server";

import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import { appUrl } from "@/lib/app-url";
import { getSession, requireUser } from "@/lib/auth";
import { clientInfo } from "@/lib/client-info";
import { emailConfigured, sendEmail } from "@/lib/email";
import type { FormState } from "@/lib/forms";
import { checkPassword, hashPassword, passwordProblem } from "@/lib/password";
import { createResetToken, verifyResetToken } from "@/lib/password-reset";
import { prisma } from "@/lib/prisma";
import { TOO_MANY, allow } from "@/lib/rate-limit";
import { logSecurity } from "@/lib/security-events";
import { revokeSessions } from "@/lib/session";

export async function requestPasswordReset(_: FormState, formData: FormData): Promise<FormState> {
  const raw = String(formData.get("email") ?? "");
  const values = { email: raw };
  const email = z.string().trim().toLowerCase().email().max(160).safeParse(raw);
  if (!email.success) return { values, fieldErrors: { email: "Adresse e-mail invalide." } };
  if (!emailConfigured()) return { values, error: "L'envoi d'e-mails n'est pas encore activé sur SADO. Contactez l'équipe SADO." };
  const { ip } = await clientInfo();
  if (!(await allow("reset-ip", ip, 20, 60 * 60))) return { values, error: TOO_MANY };

  // Après la réponse : le temps de réponse ne révèle pas si le compte existe.
  after(async () => {
    if (!(await allow("reset", email.data, 3, 60 * 60))) return;
    const user = await prisma.user.findUnique({ where: { email: email.data }, select: { id: true, name: true, email: true, passwordHash: true } });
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
  const user = await verifyResetToken(String(token));
  if (!user) return { error: "Ce lien a expiré ou a déjà servi. Demandez-en un nouveau." };
  const password = String(formData.get("password") ?? "");
  const problem = await passwordProblem(password, [user.name, user.email]);
  if (problem) return { fieldErrors: { password: problem } };

  // Le lien reçu prouve que l'adresse est bien la sienne. Si elle n'avait jamais été
  // confirmée, une double authentification posée avant l'a peut-être été par un autre.
  const firstProof = user.emailVerifiedAt ? {} : { emailVerifiedAt: new Date(), twoFactor: null, totpSecret: null, totpLastStep: null, recoveryCodes: [] };
  const passwordHash = await hashPassword(password);
  const updated = await prisma.user.updateMany({ where: { id: user.id, passwordHash: user.passwordHash }, data: { passwordHash, ...firstProof } });
  if (updated.count === 0) return { error: "Ce lien a expiré ou a déjà servi. Demandez-en un nouveau." };
  await revokeSessions(user.id);
  await logSecurity(user, "PASSWORD_CHANGED");
  // Connexion normale ensuite : la double authentification n'est jamais contournée.
  redirect("/login?reset=1");
}

export async function updateName(_: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const name = z.string().trim().min(2, "Entrez votre nom complet.").max(80, "80 caractères maximum.").safeParse(String(formData.get("name") ?? ""));
  if (!name.success) return { fieldErrors: { name: name.error.issues[0]!.message } };
  await prisma.user.update({ where: { id: user.id }, data: { name: name.data } });
  return { success: "Nom enregistré." };
}

export async function changePassword(_: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const session = (await getSession())!;
  if (!(await allow("confirm", user.id, 10, 15 * 60))) return { error: TOO_MANY };
  const { passwordHash } = await prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { passwordHash: true } });
  if (!(await checkPassword(String(formData.get("current") ?? "").slice(0, 200), passwordHash))) return { fieldErrors: { current: "Mot de passe actuel incorrect." } };
  const password = String(formData.get("password") ?? "");
  const problem = await passwordProblem(password, [user.name, user.email]);
  if (problem) return { fieldErrors: { password: problem } };
  await prisma.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(password) } });
  await revokeSessions(user.id, session.id);
  await logSecurity(user, "PASSWORD_CHANGED");
  return { success: "Mot de passe modifié. Vos autres appareils sont déconnectés." };
}
