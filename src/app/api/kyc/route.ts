import { NextResponse } from "next/server";
import { after } from "next/server";
import { z } from "zod";
import { appUrl } from "@/lib/app-url";
import { getCurrentUser, needsEmailCheck } from "@/lib/auth";
import { encrypt, encryptBytes } from "@/lib/crypto";
import { sendEmail } from "@/lib/email";
import { gestureFor, numberHash } from "@/lib/kyc";
import { KYC_DOCUMENTS, KYC_FILES, KYC_MAX_BYTES, kycDocument } from "@/lib/kyc-fields";
import { prisma } from "@/lib/prisma";
import { TOO_MANY, allow } from "@/lib/rate-limit";
import { logSecurity } from "@/lib/security-events";

// Réception de la pièce d'identité et des selfies. Tout est chiffré avant l'enregistrement.

const YEAR = 365.25 * 24 * 60 * 60 * 1000;
const date = (message: string) => z.string().regex(/^\d{4}-\d{2}-\d{2}$/, message).transform((v) => new Date(`${v}T00:00:00Z`)).refine((d) => !Number.isNaN(d.getTime()), message);

const schema = z.object({
  document: z.enum(KYC_DOCUMENTS.map((d) => d.id), "Choisissez un document."),
  country: z.string().trim().min(2, "Indiquez le pays.").max(60),
  fullName: z.string().trim().min(3, "Indiquez votre nom complet.").max(120),
  number: z.string().trim().min(4, "Numéro trop court.").max(40),
  birthDate: date("Date de naissance invalide.").refine((d) => Date.now() - d.getTime() >= 18 * YEAR, "Vous devez avoir au moins 18 ans.").refine((d) => Date.now() - d.getTime() < 110 * YEAR, "Date de naissance invalide."),
  expiresOn: date("Date d'expiration invalide.").refine((d) => d.getTime() > Date.now(), "Ce document est expiré."),
});

const fail = (error: string, status = 400, fieldErrors?: Record<string, string>) => NextResponse.json({ error, fieldErrors }, { status });

export async function POST(request: Request) {
  // Formulaire envoyé depuis un autre site : refusé.
  const origin = request.headers.get("origin");
  if (!origin || new URL(origin).host !== request.headers.get("host")) return fail("Demande refusée.", 403);
  const user = await getCurrentUser();
  if (!user || needsEmailCheck(user)) return fail("Reconnectez-vous, puis réessayez.", 401);
  if (Number(request.headers.get("content-length") ?? 0) > 4_400_000) return fail("Photos trop lourdes.", 413);
  if (!(await allow("kyc", user.id, 10, 24 * 60 * 60))) return fail(TOO_MANY, 429);

  const current = await prisma.kyc.findUnique({ where: { userId: user.id }, select: { id: true, status: true, attempts: true } });
  if (current && current.status !== "REJECTED") return fail(current.status === "APPROVED" ? "Votre identité est déjà vérifiée." : "Votre dossier est déjà en cours d'examen.", 409);

  const form = await request.formData().catch(() => null);
  if (!form) return fail("Envoi incomplet. Réessayez.");
  const parsed = schema.safeParse(Object.fromEntries(["document", "country", "fullName", "number", "birthDate", "expiresOn"].map((k) => [k, String(form.get(k) ?? "")])));
  if (!parsed.success) return fail("Vérifiez les champs indiqués.", 400, Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message])));
  const { number, ...info } = parsed.data;

  const files: { kind: (typeof KYC_FILES)[keyof typeof KYC_FILES]; data: Uint8Array<ArrayBuffer> }[] = [];
  for (const [name, kind] of Object.entries(KYC_FILES)) {
    if (kind === "BACK" && !kycDocument(info.document)!.back) continue;
    const file = form.get(name);
    if (!(file instanceof File) || file.size === 0) return fail("Il manque une photo.");
    const bytes = Buffer.from(await file.arrayBuffer());
    // Vraie image JPEG, quoi que prétende le navigateur.
    if (file.size > KYC_MAX_BYTES || bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) return fail("Photo illisible ou trop lourde.");
    files.push({ kind, data: encryptBytes(bytes) });
  }

  const attempts = (current?.attempts ?? 0) + 1;
  const data = { ...info, status: "PENDING" as const, number: encrypt(number), numberHash: numberHash(info.country, number), gesture: gestureFor(user.id, attempts), attempts, reason: null, submittedAt: new Date(), reviewedAt: null };
  try {
    await prisma.$transaction(async (tx) => {
      if (current) {
        // Deux envois simultanés : un seul passe.
        const updated = await tx.kyc.updateMany({ where: { id: current.id, status: "REJECTED" }, data });
        if (updated.count === 0) throw Object.assign(new Error("déjà envoyé"), { code: "P2002" });
        await tx.kycFile.deleteMany({ where: { kycId: current.id } });
      }
      const id = current?.id ?? (await tx.kyc.create({ data: { userId: user.id, ...data }, select: { id: true } })).id;
      await tx.kycFile.createMany({ data: files.map((f) => ({ kycId: id, ...f })) });
    }, { timeout: 20_000 });
  } catch (error) {
    if ((error as { code?: string }).code !== "P2002") throw error;
    return fail("Votre dossier est déjà en cours d'examen.", 409);
  }
  await logSecurity(user, "KYC_SENT");
  after(async () => {
    const admins = await prisma.user.findMany({ where: { role: "ADMIN" }, select: { email: true } });
    for (const { email } of admins) {
      await sendEmail({ to: email, subject: "Identité à vérifier", heading: "Un vendeur attend votre vérification", lines: ["Comparez la pièce d'identité et les selfies, puis validez ou refusez le dossier."], action: { label: "Voir le dossier", url: `${appUrl()}/admin/kyc` } });
    }
  });
  return NextResponse.json({ ok: true });
}
