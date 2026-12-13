import type { Metadata } from "next";
import { Zap } from "lucide-react";
import { ComingSoon } from "@/components/coming-soon";

export const metadata: Metadata = { title: "Automatisation" };

export default function Page() {
  return <ComingSoon title="Automatisation" icon={Zap} phase={5} description="Envoyez automatiquement vos ventes vers vos autres outils grâce aux webhooks." />;
}
