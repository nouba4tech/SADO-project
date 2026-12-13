import type { Metadata } from "next";
import { LayoutGrid } from "lucide-react";
import { ComingSoon } from "@/components/coming-soon";

export const metadata: Metadata = { title: "Autres" };

export default function Page() {
  return <ComingSoon title="Autres" icon={LayoutGrid} phase={5} description="Clients, codes promo, avis, membres de l'équipe et exportations." />;
}
