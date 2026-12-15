import { z } from "zod";

// Outils partagés par les Server Actions des formulaires.

export type FormState = {
  error?: string;
  success?: string;
  fieldErrors?: Record<string, string>;
  // Valeurs saisies, renvoyées en cas d'erreur (React vide le formulaire après l'envoi).
  values?: Record<string, string>;
};

export function formValues(formData: FormData) {
  const out: Record<string, string> = {};
  for (const [key, value] of formData) if (typeof value === "string" && !key.startsWith("$")) out[key] = value;
  return out;
}

export function issuesToFields(error: z.ZodError) {
  const out: Record<string, string> = {};
  for (const issue of error.issues) out[String(issue.path[0])] ??= issue.message;
  return out;
}

export const phoneSchema = z
  .string()
  .trim()
  .transform((v) => v.replace(/[\s.\-()]/g, ""))
  .pipe(z.string().regex(/^\+?\d{8,15}$/, "Numéro invalide (8 chiffres minimum, ex : +235 66 00 00 00)."));

// "15 000" -> 15000 ; NaN si ce n'est pas un entier positif.
export function parseAmount(value: unknown) {
  const raw = String(value ?? "").replace(/[\s  .]/g, "");
  return /^\d{1,9}$/.test(raw) ? Number(raw) : NaN;
}
