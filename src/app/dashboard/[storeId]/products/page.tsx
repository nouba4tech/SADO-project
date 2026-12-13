import type { Metadata } from "next";
import { Boxes } from "lucide-react";
import { ComingSoon } from "@/components/coming-soon";

export const metadata: Metadata = { title: "Produits" };

export default function Page() {
  return <ComingSoon title="Produits" icon={Boxes} phase={2} description="Créez vos produits digitaux et services : image, prix, fichier à livrer, description et bouton d'achat." />;
}
