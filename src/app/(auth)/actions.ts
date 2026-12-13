"use server";

import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { createSession, deleteSession } from "@/lib/session";

export type AuthState = {
  error?: string;
  fieldErrors?: Partial<Record<"name" | "email" | "password", string>>;
  values?: { name?: string; email?: string };
};

const registerSchema = z.object({
  name: z.string().trim().min(2, "Entrez votre nom complet.").max(80),
  email: z.string().trim().toLowerCase().email("Adresse e-mail invalide."),
  password: z.string().min(8, "8 caractères minimum.").max(128),
});

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Adresse e-mail invalide."),
  password: z.string().min(1, "Entrez votre mot de passe."),
});

function fieldErrors(error: z.ZodError): AuthState["fieldErrors"] {
  const out: AuthState["fieldErrors"] = {};
  for (const issue of error.issues) {
    const key = issue.path[0] as keyof NonNullable<AuthState["fieldErrors"]>;
    out[key] ??= issue.message;
  }
  return out;
}

// N'accepte que des chemins internes pour éviter les redirections vers un autre site.
function safeNext(value: FormDataEntryValue | null): string | null {
  const next = typeof value === "string" ? value : "";
  return next.startsWith("/") && !next.startsWith("//") ? next : null;
}

export async function register(_: AuthState, formData: FormData): Promise<AuthState> {
  const raw = {
    name: String(formData.get("name") ?? ""),
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
  };
  const parsed = registerSchema.safeParse(raw);
  const values = { name: raw.name, email: raw.email };
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error), values };

  const exists = await prisma.user.findUnique({ where: { email: parsed.data.email } });
  if (exists) return { fieldErrors: { email: "Un compte existe déjà avec cette adresse." }, values };

  const user = await prisma.user.create({
    data: {
      name: parsed.data.name,
      email: parsed.data.email,
      passwordHash: await bcrypt.hash(parsed.data.password, 10),
    },
  });
  await createSession(user.id);
  redirect("/dashboard/new");
}

export async function login(_: AuthState, formData: FormData): Promise<AuthState> {
  const raw = {
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
  };
  const parsed = loginSchema.safeParse(raw);
  const values = { email: raw.email };
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error), values };

  const user = await prisma.user.findUnique({ where: { email: parsed.data.email } });
  const valid = user && (await bcrypt.compare(parsed.data.password, user.passwordHash));
  if (!user || !valid) return { error: "E-mail ou mot de passe incorrect.", values };

  await createSession(user.id);
  redirect(safeNext(formData.get("next")) ?? "/dashboard");
}

export async function logout() {
  await deleteSession();
  redirect("/login");
}
