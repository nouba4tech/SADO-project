import "server-only";
import { createTransport } from "nodemailer";

// E-mails transactionnels, par l'un des deux moyens :
// - Resend (https://resend.com) : RESEND_API_KEY et EMAIL_FROM, avec un domaine vérifié ;
// - une boîte existante en SMTP, par exemple Gmail : SMTP_USER et SMTP_PASSWORD.
// Sans aucun des deux, rien n'est envoyé et le code de connexion n'est pas exigé.

const resendReady = () => Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
const smtpReady = () => Boolean(process.env.SMTP_USER && process.env.SMTP_PASSWORD);

export function emailConfigured() {
  return resendReady() || smtpReady();
}

async function sendBySmtp(message: { to: string; subject: string; html: string; text: string; replyTo?: string }) {
  const port = Number(process.env.SMTP_PORT || 465);
  const transport = createTransport({
    host: process.env.SMTP_HOST || "smtp.gmail.com",
    port,
    secure: port === 465,
    // Jamais de mot de passe envoyé sur une connexion non chiffrée.
    requireTLS: port !== 465,
    // Google affiche le mot de passe d'application avec des espaces.
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD!.replace(/\s/g, "") },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
  });
  try {
    await transport.sendMail({ from: process.env.EMAIL_FROM || `SADO <${process.env.SMTP_USER}>`, ...message });
  } finally {
    transport.close();
  }
}

type Email = {
  to: string;
  subject: string;
  heading: string;
  lines: string[];
  action?: { label: string; url: string };
  replyTo?: string | null;
  color?: string;
};

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

function render({ heading, lines, action, color = "#036BF0" }: Email) {
  const paragraphs = lines.map((l) => `<p style="margin:0 0 14px;line-height:1.6;color:#334155">${escapeHtml(l)}</p>`).join("");
  const button = action
    ? `<p style="margin:24px 0"><a href="${escapeHtml(action.url)}" style="display:inline-block;background:${escapeHtml(color)};color:#fff;text-decoration:none;font-weight:700;padding:14px 22px;border-radius:12px">${escapeHtml(action.label)}</a></p>
<p style="margin:0 0 14px;font-size:12px;color:#64748b">Si le bouton ne marche pas, copiez ce lien :<br>${escapeHtml(action.url)}</p>`
    : "";
  return `<!doctype html><html lang="fr"><body style="margin:0;background:#f6f8fc;font-family:Arial,Helvetica,sans-serif;padding:24px">
<div style="max-width:520px;margin:0 auto;background:#fff;border-radius:16px;padding:28px">
<h1 style="margin:0 0 18px;font-size:22px;color:#0f172a">${escapeHtml(heading)}</h1>${paragraphs}${button}
</div><p style="text-align:center;font-size:12px;color:#94a3b8">Envoyé par SADO</p></body></html>`;
}

// Renvoie false en cas d'échec : un e-mail ne doit jamais bloquer une vente.
export async function sendEmail(email: Email): Promise<boolean> {
  if (!emailConfigured()) return false;
  const subject = email.subject.replace(/[\r\n]+/g, " ");
  const html = render(email);
  const text = [email.heading, ...email.lines, ...(email.action ? [`${email.action.label} : ${email.action.url}`] : [])].join("\n\n");
  try {
    if (!resendReady()) {
      await sendBySmtp({ to: email.to, subject, html, text, replyTo: email.replyTo ?? undefined });
      return true;
    }
    const response = await fetch(`${process.env.RESEND_API_URL ?? "https://api.resend.com"}/emails`, {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM,
        to: [email.to],
        subject,
        html,
        text,
        ...(email.replyTo ? { reply_to: email.replyTo } : {}),
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) console.error("E-mail refusé par Resend", response.status, await response.text());
    return response.ok;
  } catch (error) {
    console.error("E-mail non envoyé", error);
    return false;
  }
}
