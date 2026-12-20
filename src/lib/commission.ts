import { formatFCFA } from "./format";
import { prisma } from "./prisma";

// Commission SaDo : un pourcentage retiré de chaque vente, avant le versement au vendeur.
// Le client paie le prix affiché ; le vendeur reçoit ce prix moins la commission.
// Le taux se change sans toucher au code via PlatformSetting (clé ci-dessous).

export const DEFAULT_COMMISSION_PERCENT = 7;
const SETTING_KEY = "commission_percent";

export async function getCommissionPercent(): Promise<number> {
  const setting = await prisma.platformSetting.findUnique({ where: { key: SETTING_KEY } });
  const value = Number(setting?.value);
  return Number.isFinite(value) && value >= 0 && value < 100 ? value : DEFAULT_COMMISSION_PERCENT;
}

// Répartit un montant payé (en FCFA entiers) entre SaDo et le vendeur.
// La commission est arrondie à l'unité la plus proche.
export function splitSale(total: number, commissionPercent: number) {
  const fees = Math.round((total * commissionPercent) / 100);
  return { total, fees, sellerAmount: total - fees };
}

export async function setCommissionPercent(percent: number) {
  const value = String(percent);
  await prisma.platformSetting.upsert({ where: { key: SETTING_KEY }, create: { key: SETTING_KEY, value }, update: { value } });
}

// 7.5 -> "7,5 %"
export const formatPercent = (percent: number) => `${String(percent).replace(".", ",")}\u00a0%`;

export async function commissionNote() {
  const percent = await getCommissionPercent();
  return `Commission ${formatPercent(percent)} : sur ${formatFCFA(10_000)}, vous recevez ${formatFCFA(splitSale(10_000, percent).sellerAmount)}. Le client paie en plus les frais Mobile Money.`;
}
