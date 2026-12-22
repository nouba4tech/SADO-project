import "server-only";
import { notifyAdmins } from "./admins";
import { appUrl } from "./app-url";
import { decryptBytes } from "./crypto";
import { sendEmail } from "./email";
import { FACE_LABELS } from "./kyc-fields";
import { prisma } from "./prisma";

// Examen d'un dossier d'identité, sans personne : reconnaissance faciale, puis
// validation ou refus automatique avec le motif expliqué au vendeur. L'équipe
// n'intervient qu'en dernier recours (analyse impossible, ou 3e essai sans succès).

const AUTO_KEY = "kyc_auto";
// À partir de cet essai, un dossier non validé passe à l'équipe au lieu d'être refusé :
// un vrai vendeur ne reste jamais bloqué par une erreur de l'algorithme.
const HUMAN_AFTER = 3;

export async function autoKycEnabled() {
  const setting = await prisma.platformSetting.findUnique({ where: { key: AUTO_KEY } });
  return setting?.value !== "off";
}

export async function setAutoKyc(on: boolean) {
  const value = on ? "on" : "off";
  await prisma.platformSetting.upsert({ where: { key: AUTO_KEY }, create: { key: AUTO_KEY, value }, update: { value } });
}

export async function tellSeller(email: string, approved: boolean, reason?: string) {
  await sendEmail({
    to: email,
    subject: approved ? "Votre identité est vérifiée" : "Votre vérification d'identité est à refaire",
    heading: approved ? "Votre identité est vérifiée" : "Vérification à refaire",
    lines: approved ? ["Vous pouvez maintenant retirer vos gains."] : [`Motif : ${reason}`, "Envoyez de nouvelles photos depuis Paramètres, onglet Retrait."],
    action: { label: "Ouvrir SaDo", url: `${appUrl()}/dashboard` },
  });
}

const DUPLICATE = "Cette pièce d'identité est déjà liée à un autre compte SaDo. Écrivez-nous sur WhatsApp si c'est une erreur.";

// Compare les visages d'un dossier, enregistre le verdict et décide. Ne lève jamais
// d'erreur : en cas de problème, le dossier attend simplement l'équipe.
export async function runFaceCheck(kycId: string, { decide = true } = {}) {
  const kyc = await prisma.kyc.findUnique({
    where: { id: kycId },
    select: { id: true, status: true, attempts: true, numberHash: true, fullName: true, files: true, user: { select: { name: true, email: true } } },
  });
  if (!kyc) return null;
  const photo = (kind: string) => {
    const file = kyc.files.find((f) => f.kind === kind);
    return file ? decryptBytes(file.data) : null;
  };
  const [front, selfie, gesture] = [photo("FRONT"), photo("SELFIE"), photo("GESTURE")];

  let verdict = "ERROR";
  let problem: string | undefined;
  let scores: { faceScore: number | null; faceGestureScore: number | null } = { faceScore: null, faceGestureScore: null };
  if (front && selfie && gesture) {
    try {
      const { compareFaces } = await import("./face");
      const result = await compareFaces(front, selfie, gesture);
      verdict = result.verdict;
      problem = result.problem;
      scores = { faceScore: result.score, faceGestureScore: result.gestureScore };
    } catch (error) {
      console.error("Reconnaissance faciale", kycId, error instanceof Error ? error.message : error);
    }
  }
  await prisma.kyc.update({ where: { id: kycId }, data: { faceCheck: verdict, faceCheckedAt: new Date(), ...scores } });
  if (!decide || kyc.status !== "PENDING") return verdict;

  const auto = await autoKycEnabled();
  const twins = await prisma.kyc.count({ where: { numberHash: kyc.numberHash, NOT: { id: kycId } } });
  const decision: { approve: boolean } | { reject: string } | null = !auto || verdict === "ERROR"
    ? null
    : twins > 0
      ? { reject: DUPLICATE }
      : verdict === "MATCH"
        ? { approve: true }
        : kyc.attempts >= HUMAN_AFTER
          ? null
          : { reject: problem ?? "Photos inutilisables : reprenez-les nettes et bien éclairées." };

  if (decision && "approve" in decision) {
    const done = await prisma.kyc.updateMany({ where: { id: kycId, status: "PENDING" }, data: { status: "APPROVED", autoApproved: true, reviewedAt: new Date(), reason: null } });
    if (done.count === 1) await tellSeller(kyc.user.email, true);
    return verdict;
  }
  if (decision && "reject" in decision) {
    const done = await prisma.kyc.updateMany({ where: { id: kycId, status: "PENDING" }, data: { status: "REJECTED", autoRejected: true, reviewedAt: new Date(), reason: decision.reject } });
    if (done.count === 1) await tellSeller(kyc.user.email, false, decision.reject);
    return verdict;
  }

  // Dernier recours : l'équipe tranche.
  const why = !auto
    ? "Validation manuelle choisie dans Réglages."
    : verdict === "ERROR"
      ? "L'analyse automatique n'a pas pu se faire."
      : `${kyc.attempts}e essai sans validation automatique : vérifiez vous-même pour ne pas bloquer un vrai vendeur.`;
  await notifyAdmins({
    subject: "Identité à vérifier",
    heading: "Un dossier attend votre décision",
    lines: [`${kyc.user.name} (${kyc.user.email}).`, `Reconnaissance faciale : ${FACE_LABELS[verdict] ?? verdict}.`, why],
    action: { label: "Voir le dossier", url: `${appUrl()}/admin/kyc/${kycId}` },
  });
  return verdict;
}

// Tâche quotidienne : relance les analyses manquées, puis résume la journée à l'équipe.
export async function dailyKycRound() {
  const missed = await prisma.kyc.findMany({
    where: { status: "PENDING", OR: [{ faceCheck: null }, { faceCheck: "ERROR" }], submittedAt: { lt: new Date(Date.now() - 5 * 60 * 1000) } },
    select: { id: true },
    take: 3,
  });
  for (const { id } of missed) await runFaceCheck(id).catch((error) => console.error("Identité", id, error));

  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const [approved, rejected, waiting] = await Promise.all([
    prisma.kyc.count({ where: { autoApproved: true, reviewedAt: { gte: since } } }),
    prisma.kyc.count({ where: { autoRejected: true, reviewedAt: { gte: since } } }),
    prisma.kyc.count({ where: { status: "PENDING" } }),
  ]);
  if (approved + rejected + waiting === 0) return;
  await notifyAdmins({
    subject: `Identités : ${approved} validée${approved > 1 ? "s" : ""}, ${rejected} refusée${rejected > 1 ? "s" : ""} automatiquement`,
    heading: "Résumé des vérifications d'identité (24 h)",
    lines: [
      `${approved} identité${approved > 1 ? "s" : ""} validée${approved > 1 ? "s" : ""} automatiquement.`,
      `${rejected} dossier${rejected > 1 ? "s" : ""} refusé${rejected > 1 ? "s" : ""} automatiquement (photos à refaire, visage différent ou pièce déjà utilisée).`,
      waiting ? `${waiting} dossier${waiting > 1 ? "s" : ""} attend${waiting > 1 ? "ent" : ""} votre décision.` : "Aucun dossier ne vous attend.",
    ],
    action: { label: "Voir les identités", url: `${appUrl()}/admin/kyc` },
  });
}
