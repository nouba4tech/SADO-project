import "server-only";
import { sendEmail } from "./email";
import { prisma } from "./prisma";

// Adresses de l'équipe SaDo déclarées dans Vercel (ADMIN_EMAILS, séparées par des virgules).
export function adminEmails() {
  return (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export function isListedAdmin(email: string) {
  return adminEmails().includes(email.toLowerCase());
}

// Prévient toute l'équipe : comptes ADMIN et adresses de ADMIN_EMAILS, même
// avant leur première connexion. Une adresse ne reçoit jamais deux fois le message.
export async function notifyAdmins(message: Omit<Parameters<typeof sendEmail>[0], "to">) {
  const admins = await prisma.user.findMany({ where: { role: "ADMIN" }, select: { email: true } });
  const to = new Set([...admins.map((a) => a.email.toLowerCase()), ...adminEmails()]);
  for (const email of to) {
    try {
      await sendEmail({ ...message, to: email });
    } catch (error) {
      console.error("E-mail équipe", error);
    }
  }
}
