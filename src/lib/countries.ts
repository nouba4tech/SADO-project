import "server-only";
import { MOBILE_COUNTRIES, PAYOUT_COUNTRIES } from "./payments";
import { countryName } from "./visits";

const ALL =
  "AF ZA AL DZ DE AD AO AG SA AR AM AU AT AZ BS BH BD BB BE BZ BJ BT BY BO BA BW BR BN BG BF BI KH CM CA CV CL CN CY CO KM CG CD KR CR CI HR CU DK DJ DM EG AE EC ER ES EE SZ US ET FJ FI FR GA GM GE GH GR GD GP GT GN GQ GW GY GF HT HN HK HU IN ID IQ IR IE IS IL IT JM JP JO KZ KE KG KI KW LA LS LV LB LR LY LI LT LU MO MK MG MY MW MV ML MT MA MQ MU MR YT MX MD MC MN ME MZ MM NA NP NI NE NG NO NC NZ OM UG UZ PK PA PG PY NL PE PH PL PF PT PR QA CF DO RE RO GB RU RW BL KN MF PM VC LC SV WS SM ST SN RS SC SL SG SK SI SO SD SS LK SE CH SR SY TJ TW TZ TD CZ PS TH TL TG TO TT TN TM TR TV UA UY VU VA VE VN YE ZM ZW".split(" ");

export const isCountry = (code: string) => ALL.includes(code);

// Pays à Mobile Money d'abord, puis le reste du monde, par ordre alphabétique.
const named = (codes: string[]) => codes.map((code) => ({ code, name: countryName(code) })).sort((a, b) => a.name.localeCompare(b.name, "fr"));

export function countryOptions() {
  return { mobile: named(MOBILE_COUNTRIES), others: named(ALL.filter((c) => !MOBILE_COUNTRIES.includes(c))) };
}

// Pays où un vendeur peut recevoir ses retraits.
export const payoutCountries = (): CountryOptions => ({ mobile: named(PAYOUT_COUNTRIES), others: [] });

export type CountryOptions = ReturnType<typeof countryOptions>;
