import "server-only";
import { headers } from "next/headers";

// Adresse IP fournie par Vercel (le visiteur ne peut pas la falsifier) et nom lisible de l'appareil.

type Headers = { get(name: string): string | null };

export function ipFrom(h: Headers) {
  return (h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0] ?? "").trim().slice(0, 45) || "inconnue";
}

const BROWSERS: [RegExp, string][] = [
  [/edg/i, "Edge"],
  [/opr|opera/i, "Opera"],
  [/samsungbrowser/i, "Samsung Internet"],
  [/firefox|fxios/i, "Firefox"],
  [/chrome|crios/i, "Chrome"],
  [/safari/i, "Safari"],
];
const SYSTEMS: [RegExp, string][] = [
  [/android/i, "Android"],
  [/iphone|ipad/i, "iPhone ou iPad"],
  [/windows/i, "Windows"],
  [/mac os/i, "Mac"],
  [/linux/i, "Linux"],
];

export function deviceFrom(h: Headers) {
  const ua = h.get("user-agent") ?? "";
  const find = (list: [RegExp, string][]) => list.find(([pattern]) => pattern.test(ua))?.[1];
  return `${find(BROWSERS) ?? "Navigateur inconnu"} sur ${find(SYSTEMS) ?? "appareil inconnu"}`;
}

export async function clientInfo() {
  const h = await headers();
  return { ip: ipFrom(h), device: deviceFrom(h) };
}
