import "server-only";
import { createHash } from "node:crypto";
import bcrypt from "bcryptjs";

// Règles et empreintes des mots de passe.

const COST = 12;
export const hashPassword = (password: string) => bcrypt.hash(password, COST);

// Compte inexistant : on compare quand même, pour que le temps de réponse ne le révèle pas.
let decoy: Promise<string> | undefined;
export async function checkPassword(password: string, hash: string | undefined) {
  const valid = await bcrypt.compare(password, hash ?? (await (decoy ??= hashPassword("compte-inexistant"))));
  return hash !== undefined && valid;
}

// Mots de passe déjà divulgués lors de fuites. Seuls les 5 premiers caractères de
// l'empreinte partent vers le service : le mot de passe ne quitte jamais SaDo.
async function isLeaked(password: string) {
  const digest = createHash("sha1").update(password).digest("hex").toUpperCase();
  try {
    const response = await fetch(`https://api.pwnedpasswords.com/range/${digest.slice(0, 5)}`, { headers: { "Add-Padding": "true" }, signal: AbortSignal.timeout(2500), cache: "no-store" });
    if (!response.ok) return false;
    return (await response.text()).split("\n").some((line) => {
      const [suffix, count] = line.trim().split(":");
      return suffix === digest.slice(5) && Number(count) > 0;
    });
  } catch {
    return false; // service injoignable : on ne bloque pas l'utilisateur
  }
}

export async function passwordProblem(password: string, personal: string[] = []): Promise<string | null> {
  if (password.length < 8) return "8 caractères minimum.";
  if (Buffer.byteLength(password) > 72) return "Mot de passe trop long (72 caractères maximum).";
  const lower = password.toLowerCase();
  const words = personal.flatMap((p) => p.toLowerCase().split(/[\s@]+/)).filter((w) => w.length >= 4);
  if (words.some((w) => lower.includes(w))) return "N'utilisez ni votre nom ni votre adresse e-mail.";
  if (new Set(lower).size < 4) return "Mot de passe trop simple.";
  if (await isLeaked(password)) return "Ce mot de passe est connu des pirates (il figure dans des fuites de données). Choisissez-en un autre.";
  return null;
}
