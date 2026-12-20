// Moyens de paiement proposés à l'acheteur, selon son pays.
// Le mode dépend uniquement de la clé MONERAILS_API_KEY :
// - absente : simulation, aucun argent ne circule ;
// - mr_test_... : bac à sable du prestataire, parcours réel avec de l'argent fictif ;
// - mr_live_... : vrais paiements.

// Opérateurs Mobile Money : notre identifiant, le code chez Monerails et le nom affiché.
const OPERATORS = {
  AIRTEL_MONEY: ["AIRTEL", "Airtel Money"],
  MOOV_MONEY: ["MOOV", "Moov Money"],
  ORANGE_MONEY: ["ORANGE", "Orange Money"],
  MTN_MONEY: ["MTN", "MTN MoMo"],
  WAVE: ["WAVE", "Wave"],
  DJAMO: ["DJAMO", "Djamo"],
  FREE: ["FREE", "Mixx by Yas"],
  TMONEY: ["TMONEY", "Mixx by Yas"],
  TIGO: ["TIGO", "Mixx by Yas"],
  EMONEY: ["EMONEY", "E-money"],
  CELTIIS: ["CELTIIS", "Celtiis Cash"],
  CORIS: ["CORIS", "Coris Money"],
  MPESA: ["MPESA", "M-Pesa"],
  VODACOM: ["VODACOM", "Vodacom M-Pesa"],
  AFRIMONEY: ["AFRIMONEY", "Afrimoney"],
  AMANATA: ["AMANATA", "Amanata"],
  NITA: ["NITA", "Nita"],
  ZAMANI: ["ZAMANI", "Zamani Cash"],
} as const;
type OperatorId = keyof typeof OPERATORS;

type MobileCountry = {
  dial: string;
  // Nombre de chiffres du numéro national.
  digits: [number, number];
  currency: string;
  // Frais d'encaissement de Monerails (https://monerails.com/fr/pricing), payés par l'acheteur.
  // Un seul taux, ou un par opérateur.
  rate: number | Partial<Record<OperatorId, number>>;
  // Frais payés par SaDo pour verser l'argent à un vendeur. Absent : versements pas encore ouverts.
  payout?: number;
  operators: OperatorId[];
};

// Pays où l'API de Monerails encaisse aujourd'hui (https://docs.monerails.com/coverage/).
const MOBILE: Record<string, MobileCountry> = {
  TD: { dial: "235", digits: [8, 8], currency: "XAF", rate: { AIRTEL_MONEY: 0.07, MOOV_MONEY: 0.05 }, payout: 0.035, operators: ["AIRTEL_MONEY", "MOOV_MONEY"] },
  CM: { dial: "237", digits: [9, 9], currency: "XAF", rate: 0.015, payout: 0.015, operators: ["ORANGE_MONEY", "MTN_MONEY"] },
  GA: { dial: "241", digits: [8, 8], currency: "XAF", rate: 0.035, payout: 0.02, operators: ["AIRTEL_MONEY", "MOOV_MONEY"] },
  CG: { dial: "242", digits: [8, 9], currency: "XAF", rate: { MTN_MONEY: 0.045, AIRTEL_MONEY: 0.055 }, payout: 0.03, operators: ["MTN_MONEY", "AIRTEL_MONEY"] },
  CF: { dial: "236", digits: [8, 8], currency: "XAF", rate: 0.055, payout: 0.045, operators: ["ORANGE_MONEY"] },
  CD: { dial: "243", digits: [9, 9], currency: "CDF", rate: 0.05, payout: 0.04, operators: ["AIRTEL_MONEY", "ORANGE_MONEY", "MPESA", "AFRIMONEY"] },
  CI: { dial: "225", digits: [10, 10], currency: "XOF", rate: 0.035, payout: 0.035, operators: ["ORANGE_MONEY", "MTN_MONEY", "MOOV_MONEY", "WAVE", "DJAMO"] },
  SN: { dial: "221", digits: [9, 9], currency: "XOF", rate: 0.035, payout: 0.035, operators: ["ORANGE_MONEY", "WAVE", "FREE", "EMONEY"] },
  BJ: { dial: "229", digits: [8, 10], currency: "XOF", rate: 0.035, payout: 0.0275, operators: ["MTN_MONEY", "MOOV_MONEY", "CELTIIS", "CORIS"] },
  TG: { dial: "228", digits: [8, 8], currency: "XOF", rate: 0.045, payout: 0.0275, operators: ["TMONEY", "MOOV_MONEY"] },
  BF: { dial: "226", digits: [8, 8], currency: "XOF", rate: 0.035, payout: 0.035, operators: ["ORANGE_MONEY", "MOOV_MONEY", "WAVE"] },
  ML: { dial: "223", digits: [8, 8], currency: "XOF", rate: 0.04, payout: 0.025, operators: ["ORANGE_MONEY", "MOOV_MONEY"] },
  NE: { dial: "227", digits: [8, 8], currency: "XOF", rate: 0.05, payout: 0.045, operators: ["AIRTEL_MONEY", "MOOV_MONEY", "AMANATA", "NITA", "ZAMANI"] },
  GW: { dial: "245", digits: [9, 9], currency: "XOF", rate: 0.04, payout: 0.03, operators: ["ORANGE_MONEY"] },
  GN: { dial: "224", digits: [9, 9], currency: "GNF", rate: 0.04, payout: 0.03, operators: ["ORANGE_MONEY", "MTN_MONEY"] },
  GM: { dial: "220", digits: [7, 7], currency: "GMD", rate: 0.04, payout: 0.03, operators: ["AFRIMONEY"] },
  UG: { dial: "256", digits: [9, 9], currency: "UGX", rate: 0.025, operators: ["MTN_MONEY", "AIRTEL_MONEY"] },
  TZ: { dial: "255", digits: [9, 9], currency: "TZS", rate: 0.025, operators: ["VODACOM", "AIRTEL_MONEY", "TIGO"] },
  RW: { dial: "250", digits: [9, 9], currency: "RWF", rate: 0.025, operators: ["MTN_MONEY", "AIRTEL_MONEY"] },
};

export const MOBILE_COUNTRIES = Object.keys(MOBILE);

// Carte bancaire (Visa, Mastercard) par Moneroo, dans le monde entier. Débitée en FCFA
// là où c'est la monnaie locale, sinon en dollars.
export const CARD = "CARD";
const CARD_RATE = 0.05;
const CARD_XAF = ["TD", "CM", "GA", "CG", "CF", "GQ"];
const CARD_XOF = ["CI", "BF", "TG", "BJ", "ML"];
const cardCurrency = (country: string) => (CARD_XAF.includes(country) ? "XAF" : CARD_XOF.includes(country) ? "XOF" : "USD");

// Marge de change : couvre l'écart entre le taux affiché et celui de la conversion réelle.
const EXCHANGE_MARGIN = 0.03;
const isFcfa = (currency: string) => currency === "XAF" || currency === "XOF";

// Combien vaut 1 FCFA dans chaque devise (src/lib/fx.ts).
export type Rates = Record<string, number>;

export function paymentMethodLabel(id: string | null | undefined) {
  if (id === CARD) return "Carte bancaire";
  return (id && OPERATORS[id as OperatorId]?.[1]) || id || "—";
}

export const operatorCode = (id: string) => OPERATORS[id as OperatorId]?.[0];

// Moyens utilisables depuis un pays. Vide si rien ne marche encore pour lui.
export function methodsFor(country: string, rates: Rates, card: boolean) {
  const mobile = MOBILE[country];
  const usable = (currency: string) => isFcfa(currency) || rates[currency] > 0;
  const ids: string[] = mobile && usable(mobile.currency) ? [...mobile.operators] : [];
  if (card && usable(cardCurrency(country))) ids.push(CARD);
  return ids.map((id) => ({ id, label: paymentMethodLabel(id) }));
}

export const dialCode = (country: string) => MOBILE[country]?.dial ?? null;

export type Quote = {
  // En FCFA : total débité, dont les frais.
  fcfa: number;
  fee: number;
  // Ce que voit l'acheteur sur son téléphone ou sa carte, en unités entières.
  amount: number;
  currency: string;
};

// Le prestataire prend son pourcentage sur tout ce qui est débité, frais compris :
// on divise donc, pour qu'il reste exactement le prix du produit.
export function quote(total: number, country: string, method: string | null | undefined, rates: Rates): Quote {
  const mobile = MOBILE[country];
  const card = method === CARD;
  const currency = card ? cardCurrency(country) : (mobile?.currency ?? "XAF");
  const own = card ? CARD_RATE : typeof mobile?.rate === "number" ? mobile.rate : (mobile?.rate[method as OperatorId] ?? 0);
  if (total <= 0) return { fcfa: 0, fee: 0, amount: 0, currency };
  const fcfa = Math.ceil(total / (1 - own - (isFcfa(currency) ? 0 : EXCHANGE_MARGIN)));
  if (isFcfa(currency)) return { fcfa, fee: fcfa - total, amount: fcfa, currency };
  // Arrondi à l'unité supérieure : le supplément fait partie des frais affichés.
  const amount = Math.ceil(fcfa * rates[currency]);
  const charged = Math.max(fcfa, Math.round(amount / rates[currency]));
  return { fcfa: charged, fee: charged - total, amount, currency };
}

// "66 00 00 00", "+235 66 00 00 00" ou "0812345678" -> numéro international sans "+",
// ou null s'il n'est pas du pays choisi.
export function mobilePhone(country: string, value: string) {
  const mobile = MOBILE[country];
  if (!mobile) return null;
  const [min, max] = mobile.digits;
  const fits = (v: string) => v.length >= min && v.length <= max;
  const digits = value.replace(/\D/g, "").replace(/^00/, "");
  let national = digits;
  if (digits.startsWith(mobile.dial) && digits.length > max) national = digits.slice(mobile.dial.length);
  // Le 0 de tête n'existe pas à l'international, sauf s'il fait partie du numéro.
  if (national.length === max + 1 && national.startsWith("0")) national = national.slice(1);
  return fits(national) ? mobile.dial + national : null;
}

export function paymentMode(): "simulation" | "sandbox" | "live" {
  const key = process.env.MONERAILS_API_KEY ?? "";
  return key.startsWith("mr_live_") ? "live" : key.startsWith("mr_test_") ? "sandbox" : "simulation";
}

// La carte n'est proposée que si elle peut vraiment être débitée (ou simulée).
export function cardEnabled() {
  return paymentMode() === "simulation" || Boolean(process.env.MONEROO_SECRET_KEY);
}

// Vrais paiements actifs : l'argent fictif des tests ne compte plus (soldes,
// statistiques, retraits).
export function paymentsAreLive() {
  return paymentMode() === "live";
}

// Filtre Prisma à ajouter à toute somme ou statistique de vente.
export function countedSales(): { test?: boolean } {
  return paymentsAreLive() ? { test: false } : {};
}

// Hors paiements réels, seule l'équipe de la boutique peut payer avec de l'argent
// fictif, pour éviter que n'importe qui récupère les fichiers gratuitement.
// PAYMENT_SIMULATION_PUBLIC=true l'ouvre à tous (démonstrations).
export function canPayWithTestMoney(isStoreTeam: boolean) {
  if (paymentsAreLive()) return false;
  return isStoreTeam || process.env.PAYMENT_SIMULATION_PUBLIC === "true";
}

// Comptes de retrait des vendeurs.
export const PAYOUT_COUNTRIES = MOBILE_COUNTRIES.filter((c) => MOBILE[c].payout);
export const payoutOperators = (country: string) => (MOBILE[country]?.payout ? MOBILE[country].operators.map((id) => ({ id, label: paymentMethodLabel(id) })) : []);
export const payoutFee = (country: string) => MOBILE[country]?.payout ?? 0.045;
export const payoutCurrency = (country: string) => MOBILE[country]?.currency ?? "XAF";

// Ce que le vendeur reçoit. En franc CFA, exactement ce qu'il retire ; ailleurs, au taux
// du jour moins la marge de change. null : devise sans taux fiable aujourd'hui.
export function payoutQuote(amount: number, country: string, rates: Rates) {
  const currency = payoutCurrency(country);
  if (isFcfa(currency)) return { sent: amount, currency };
  return rates[currency] > 0 ? { sent: Math.floor(amount * (1 - EXCHANGE_MARGIN) * rates[currency]), currency } : null;
}
