import type { Metadata } from "next";
import { TrendingUp } from "lucide-react";
import { ComingSoon } from "@/components/coming-soon";

export const metadata: Metadata = { title: "Analytiques" };

export default function Page() {
  return <ComingSoon title="Analytiques" icon={TrendingUp} phase={5} description="Visites, taux de conversion, ventes par pays, meilleurs clients et sources de trafic." />;
}
