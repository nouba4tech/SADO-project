import "server-only";
import { after } from "next/server";
import { appUrl } from "./app-url";
import { clientInfo } from "./client-info";
import { sendEmail } from "./email";
import { prisma } from "./prisma";

// Journal de sécurité, avec une alerte par e-mail pour les changements sensibles.

const EVENTS = {
  LOGIN: { label: "Connexion" },
  NEW_DEVICE: { label: "Connexion depuis un nouvel appareil", alert: true },
  PASSWORD_CHANGED: { label: "Mot de passe modifié", alert: true },
  EMAIL_CHANGED: { label: "Adresse e-mail modifiée", alert: true },
  TWO_FACTOR_ENABLED: { label: "Double authentification activée", alert: true },
  TWO_FACTOR_DISABLED: { label: "Double authentification désactivée", alert: true },
  RECOVERY_USED: { label: "Code de secours utilisé", alert: true },
  RECOVERY_RENEWED: { label: "Nouveaux codes de secours créés", alert: true },
  SESSIONS_CLOSED: { label: "Appareils déconnectés" },
  PAYOUT_CHANGED: { label: "Numéro de retrait modifié", alert: true },
  KYC_SENT: { label: "Pièce d'identité envoyée" },
  WITHDRAWAL: { label: "Retrait confirmé par code" },
  ADMIN_KYC: { label: "Identité examinée" },
  ADMIN_COMMISSION: { label: "Commission modifiée", alert: true },
  ADMIN_LEGAL: { label: "Informations légales modifiées" },
  ADMIN_SUSPEND: { label: "Boutique suspendue" },
  ADMIN_RESTORE: { label: "Boutique rétablie" },
} satisfies Record<string, { label: string; alert?: boolean }>;

export type SecurityEventType = keyof typeof EVENTS;
export const eventLabel = (type: string) => (Object.hasOwn(EVENTS, type) ? EVENTS[type as SecurityEventType].label : type);

export async function logSecurity(user: { id: string; email: string }, type: SecurityEventType, detail?: string) {
  const { ip, device } = await clientInfo();
  await prisma.securityEvent.create({ data: { userId: user.id, type, detail: detail?.slice(0, 300), ip, device } });
  const event: { label: string; alert?: boolean } = EVENTS[type];
  if (!event.alert) return;
  after(() =>
    sendEmail({
      to: user.email,
      subject: `Sécurité de votre compte SaDo : ${event.label.toLowerCase()}`,
      heading: event.label,
      lines: [
        ...(detail ? [detail] : []),
        `Appareil : ${device}. Adresse IP : ${ip}.`,
        "C'était vous ? Vous n'avez rien à faire.",
        "Ce n'était pas vous ? Choisissez tout de suite un nouveau mot de passe : tous les appareils seront déconnectés.",
      ],
      action: { label: "Sécuriser mon compte", url: `${appUrl()}/forgot-password` },
    }),
  );
}

export async function logLogin(user: { id: string; email: string }) {
  const { device } = await clientInfo();
  const seen = { userId: user.id, type: { in: ["LOGIN", "NEW_DEVICE"] } };
  const [known, any] = await Promise.all([prisma.securityEvent.count({ where: { ...seen, device } }), prisma.securityEvent.count({ where: seen })]);
  await logSecurity(user, any > 0 && known === 0 ? "NEW_DEVICE" : "LOGIN");
}
