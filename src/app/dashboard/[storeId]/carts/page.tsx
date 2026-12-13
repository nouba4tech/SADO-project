import type { Metadata } from "next";
import { ShoppingCart } from "lucide-react";
import { ComingSoon } from "@/components/coming-soon";

export const metadata: Metadata = { title: "Paniers" };

export default function Page() {
  return <ComingSoon title="Paniers" icon={ShoppingCart} phase={4} description="Voyez les commandes en attente, échouées ou abandonnées pour relancer vos clients." />;
}
