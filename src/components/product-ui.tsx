import { formatFCFA } from "@/lib/format";

type Priced = { pricingType: string; price: number; minPrice: number | null };

export function priceLabel(p: Priced) {
  if (p.pricingType === "FREE") return "Gratuit";
  if (p.pricingType === "PAY_WHAT_YOU_WANT") return p.minPrice ? `Dès ${formatFCFA(p.minPrice)}` : "Prix libre";
  return formatFCFA(p.price);
}

export function StatusBadge({ status }: { status: "DRAFT" | "PUBLISHED" }) {
  return status === "PUBLISHED" ? (
    <span className="shrink-0 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700">Publié</span>
  ) : (
    <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-600">Brouillon</span>
  );
}
