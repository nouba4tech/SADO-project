import "server-only";
import { notifyAdmins } from "./admins";
import { appUrl } from "./app-url";
import { decryptBytes } from "./crypto";
import { sendEmail } from "./email";
import { FACE_LABELS } from "./kyc-fields";
import { prisma } from "./prisma";

// Examen d'un dossier d'identité : reconnaissance faciale automatique, puis validation
// automatique si la ressemblance est nette, sinon décision de l'équipe.

const AUTO_KEY = "kyc_auto";

// Validation automatique : activée tant que l'équipe ne la coupe pas dans Réglages.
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

// Compare les visages d'un dossier et enregistre le verdict. Ne lève jamais d'erreur :
// en cas de problème, le dossier reste simplement à examiner par l'équipe.
export async function runFaceCheck(kycId: string, { notify = true } = {}) {
  const kyc = await prisma.kyc.findUnique({
    where: { id: kycId },
    select: { id: true, status: true, numberHash: true, fullName: true, files: true, user: { select: { name: true, email: true } } },
  });
  if (!kyc) return null;
  const photo = (kind: string) => {
    const file = kyc.files.find((f) => f.kind === kind);
    return file ? decryptBytes(file.data) : null;
  };
  const [front, selfie, gesture] = [photo("FRONT"), photo("SELFIE"), photo("GESTURE")];

  let verdict = "ERROR";
  let data: { faceScore: number | null; faceGestureScore: number | null } = { faceScore: null, faceGestureScore: null };
  if (front && selfie && gesture) {
    try {
      const { compareFaces } = await import("./face");
      const result = await compareFaces(front, selfie, gesture);
      verdict = result.verdict;
      data = { faceScore: result.score, faceGestureScore: result.gestureScore };
    } catch (error) {
      console.error("Reconnaissance faciale", kycId, error instanceof Error ? error.message : error);
    }
  }
  await prisma.kyc.update({ where: { id: kycId }, data: { faceCheck: verdict, faceCheckedAt: new Date(), ...data } });

  // Validation automatique : visage net, dossier encore en attente, pièce utilisée par personne d'autre.
  let approved = false;
  if (verdict === "MATCH" && kyc.status === "PENDING" && (await autoKycEnabled())) {
    const twins = await prisma.kyc.count({ where: { numberHash: kyc.numberHash, NOT: { id: kycId } } });
    if (twins === 0) {
      const updated = await prisma.kyc.updateMany({ where: { id: kycId, status: "PENDING" }, data: { status: "APPROVED", autoApproved: true, reviewedAt: new Date(), reason: null } });
      approved = updated.count === 1;
    }
  }
  if (approved) await tellSeller(kyc.user.email, true);
  if (notify) {
    await notifyAdmins(
      approved
        ? {
            subject: `Identité validée automatiquement : ${kyc.fullName}`,
            heading: "Identité validée automatiquement",
            lines: [`${kyc.user.name} (${kyc.user.email}) : le visage du selfie correspond à la pièce d'identité.`, "Vous pouvez revoir le dossier et le refuser si besoin."],
            action: { label: "Voir le dossier", url: `${appUrl()}/admin/kyc/${kycId}` },
          }
        : {
            subject: "Identité à vérifier",
            heading: "Un vendeur attend votre vérification",
            lines: [`${kyc.user.name} (${kyc.user.email}) a envoyé son dossier.`, `Reconnaissance faciale : ${FACE_LABELS[verdict] ?? verdict}.`, "Comparez la pièce d'identité et les selfies, puis validez ou refusez le dossier."],
            action: { label: "Voir le dossier", url: `${appUrl()}/admin/kyc/${kycId}` },
          },
    );
  }
  return verdict;
}
