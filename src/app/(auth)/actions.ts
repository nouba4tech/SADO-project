"use server";

import type { User } from "@prisma/client";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getCurrentUser, getSession, needsEmailCheck } from "@/lib/auth";
import { isListedAdmin } from "@/lib/admins";
import { checkCode, sendCode } from "@/lib/auth-codes";
import { clientInfo } from "@/lib/client-info";
import { formValues, issuesToFields, type FormState } from "@/lib/forms";
import { safeNext } from "@/lib/links";
import { checkPassword, hashPassword, passwordProblem } from "@/lib/password";
import { prisma } from "@/lib/prisma";
import { TOO_MANY, allow, clearLimit } from "@/lib/rate-limit";
import { logLogin } from "@/lib/security-events";
import { createSession, deleteSession, loginCodeMethod, readPendingLogin, startPendingLogin } from "@/lib/session";
import { checkSecondFactor } from "@/lib/two-factor";

const email = z.string().trim().toLowerCase().email("Adresse e-mail invalide.").max(160, "Adresse trop longue.");
const registerSchema = z.object({ name: z.string().trim().min(2, "Entrez votre nom complet.").max(80, "80 caractères maximum."), email });
const loginSchema = z.object({ email, password: z.string().min(1, "Entrez votre mot de passe.").max(200) });

// Les mots de passe et les codes ne repartent jamais vers le navigateur.
function safeValues(formData: FormData) {
  const values = formValues(formData);
  delete values.password;
  delete values.code;
  return values;
}

// Dernière étape commune : ouvre la session, puis fait confirmer l'adresse si besoin.
async function finishLogin(user: User, next: unknown): Promise<never> {
  await createSession(user.id);
  await logLogin(user);
  if (needsEmailCheck(user)) {
    await sendCode(user.id, "VERIFY_EMAIL", user.email);
    redirect("/verify-email");
  }
  const home = user.role === "ADMIN" || isListedAdmin(user.email) ? "/admin" : "/dashboard";
  redirect(safeNext(next) ?? home);
}

export async function register(_: FormState, formData: FormData): Promise<FormState> {
  const values = safeValues(formData);
  const password = String(formData.get("password") ?? "");
  const parsed = registerSchema.safeParse({ name: values.name ?? "", email: values.email ?? "" });
  if (!parsed.success) return { fieldErrors: issuesToFields(parsed.error), values };

  const { ip } = await clientInfo();
  if (!(await allow("register", ip, 20, 60 * 60))) return { error: TOO_MANY, values };
  const problem = await passwordProblem(password, [parsed.data.name, parsed.data.email]);
  if (problem) return { fieldErrors: { password: problem }, values };

  const passwordHash = await hashPassword(password);
  let user: User;
  try {
    user = await prisma.user.create({ data: { ...parsed.data, passwordHash } });
  } catch (error) {
    if ((error as { code?: string }).code !== "P2002") throw error;
    return { fieldErrors: { email: "Un compte existe déjà avec cette adresse." }, values };
  }
  return finishLogin(user, isListedAdmin(user.email) ? null : "/dashboard/new");
}

export async function login(_: FormState, formData: FormData): Promise<FormState> {
  const values = safeValues(formData);
  const parsed = loginSchema.safeParse({ email: values.email ?? "", password: String(formData.get("password") ?? "") });
  if (!parsed.success) return { fieldErrors: issuesToFields(parsed.error), values };

  // Trois limites : par compte et connexion, par connexion, et par compte toutes connexions confondues.
  const { ip } = await clientInfo();
  const pair = `${parsed.data.email}|${ip}`;
  const allowed = await Promise.all([
    allow("login", pair, 8, 15 * 60),
    allow("login-ip", ip, 100, 15 * 60),
    allow("login-email", parsed.data.email, 60, 60 * 60),
  ]);
  if (allowed.includes(false)) return { error: TOO_MANY, values };

  const user = await prisma.user.findUnique({ where: { email: parsed.data.email } });
  if (!(await checkPassword(parsed.data.password, user?.passwordHash)) || !user) return { error: "E-mail ou mot de passe incorrect.", values };
  await clearLimit("login", pair);

  // Le mot de passe ne suffit jamais : un code est toujours demandé ensuite.
  const method = loginCodeMethod(user);
  if (!method) return finishLogin(user, values.next);
  if (method === "EMAIL") {
    const error = await sendCode(user.id, "TWO_FACTOR", user.email);
    // Avec la double authentification, un code de secours reste possible sans e-mail.
    if (error && !user.twoFactor) return { error, values };
  }
  await startPendingLogin(user);
  const next = safeNext(values.next);
  redirect(`/login/verify${next ? `?next=${encodeURIComponent(next)}` : ""}`);
}

// Deuxième étape de la connexion.
export async function verifyLogin(next: string | null, _: FormState, formData: FormData): Promise<FormState> {
  const user = await readPendingLogin();
  if (!user) return { error: "Cette connexion a expiré. Recommencez depuis la page de connexion." };
  const error = await checkSecondFactor(user.id, String(formData.get("code") ?? ""));
  if (error) return { fieldErrors: { code: error } };
  // Un code reçu par e-mail prouve aussi que l'adresse est la bonne.
  if (!user.twoFactor && !user.emailVerifiedAt) {
    return finishLogin(await prisma.user.update({ where: { id: user.id }, data: { emailVerifiedAt: new Date() } }), next);
  }
  return finishLogin(user, next);
}

export async function resendLoginCode(): Promise<FormState> {
  const user = await readPendingLogin();
  if (!user || loginCodeMethod(user) !== "EMAIL") return { error: "Cette connexion a expiré." };
  const error = await sendCode(user.id, "TWO_FACTOR", user.email);
  return error ? { error } : { success: "Nouveau code envoyé." };
}

export async function verifyEmail(_: FormState, formData: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!user.emailVerifiedAt) {
    const confirmed = await checkCode(user.id, "VERIFY_EMAIL", String(formData.get("code") ?? "").replace(/\s/g, ""));
    if (confirmed !== user.email) return { fieldErrors: { code: "Code incorrect ou expiré." } };
    await prisma.user.update({ where: { id: user.id }, data: { emailVerifiedAt: new Date() } });
  }
  redirect("/dashboard");
}

export async function resendVerifyCode(): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user || user.emailVerifiedAt) return { error: "Cette adresse est déjà confirmée." };
  const error = await sendCode(user.id, "VERIFY_EMAIL", user.email);
  return error ? { error } : { success: "Code envoyé. Pensez à regarder vos spams." };
}

// Ressaisie du mot de passe avant une action sensible (voir requireFreshAuth).
export async function confirmIdentity(next: string | null, _: FormState, formData: FormData): Promise<FormState> {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!(await allow("confirm", session.user.id, 10, 15 * 60))) return { error: TOO_MANY };
  const { passwordHash } = await prisma.user.findUniqueOrThrow({ where: { id: session.user.id }, select: { passwordHash: true } });
  if (!(await checkPassword(String(formData.get("password") ?? "").slice(0, 200), passwordHash))) return { fieldErrors: { password: "Mot de passe incorrect." } };
  if (session.user.twoFactor) {
    const error = await checkSecondFactor(session.user.id, String(formData.get("code") ?? ""));
    if (error) return { fieldErrors: { code: error } };
  }
  await clearLimit("confirm", session.user.id);
  await prisma.session.updateMany({ where: { id: session.id }, data: { confirmedAt: new Date() } });
  redirect(safeNext(next) ?? "/dashboard");
}

export async function sendConfirmCode(): Promise<FormState> {
  const user = await getCurrentUser();
  if (user?.twoFactor !== "EMAIL") return { error: "Aucun code par e-mail sur ce compte." };
  const error = await sendCode(user.id, "TWO_FACTOR", user.email);
  return error ? { error } : { success: "Code envoyé." };
}

export async function logout() {
  await deleteSession();
  redirect("/login");
}
