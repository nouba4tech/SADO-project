import "server-only";
import type { Rates } from "./payments";
import { prisma } from "./prisma";

// Taux de change du jour : combien vaut 1 FCFA dans chaque devise. Le franc CFA
// d'Afrique centrale et celui d'Afrique de l'Ouest valent toujours la même chose.

const KEY = "fx_rates";
const HOUR = 3_600_000;

// Ordres de grandeur (décembre 2026) : un taux qui s'en éloigne trop est une erreur de la source.
const REFERENCE: Rates = { CDF: 3.75, GNF: 14.6, GMD: 0.121, UGX: 6.9, TZS: 4.45, RWF: 2.42, USD: 0.00163 };

let lastTry = 0;

async function download(): Promise<Rates | null> {
  try {
    const url = process.env.FX_API_URL ?? "https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/xaf.json";
    const response = await fetch(url, { signal: AbortSignal.timeout(4000), cache: "no-store" });
    const { xaf } = (await response.json()) as { xaf: Record<string, number> };
    const rates: Rates = {};
    for (const [currency, reference] of Object.entries(REFERENCE)) {
      const rate = xaf[currency.toLowerCase()];
      if (rate > reference * 0.6 && rate < reference * 1.6) rates[currency] = rate;
      else console.error("Taux de change écarté", currency, rate);
    }
    return Object.keys(rates).length ? rates : null;
  } catch (error) {
    console.error("Taux de change indisponibles", error instanceof Error ? error.message : error);
    return null;
  }
}

// Une devise absente du résultat n'est simplement pas proposée à l'acheteur.
export async function getRates(): Promise<Rates> {
  const setting = await prisma.platformSetting.findUnique({ where: { key: KEY } });
  const saved = setting ? (JSON.parse(setting.value) as { at: number; rates: Rates }) : null;
  const age = saved ? Date.now() - saved.at : Infinity;
  if (saved && age < 20 * HOUR) return saved.rates;
  if (Date.now() - lastTry > 5 * 60_000) {
    lastTry = Date.now();
    const rates = await download();
    if (rates) {
      const value = JSON.stringify({ at: Date.now(), rates });
      await prisma.platformSetting.upsert({ where: { key: KEY }, create: { key: KEY, value }, update: { value } });
      return rates;
    }
  }
  // Source en panne : les derniers taux restent bons quelques jours.
  return saved && age < 7 * 24 * HOUR ? saved.rates : {};
}
