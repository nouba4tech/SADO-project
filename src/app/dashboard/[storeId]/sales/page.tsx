import type { Metadata } from "next";
import { ReceiptText } from "lucide-react";
import { ComingSoon } from "@/components/coming-soon";

export const metadata: Metadata = { title: "Ventes" };

export default function Page() {
  return <ComingSoon title="Ventes" icon={ReceiptText} phase={4} description="Retrouvez chaque vente avec sa référence, le client, le produit et le montant, et exportez vos données." />;
}
