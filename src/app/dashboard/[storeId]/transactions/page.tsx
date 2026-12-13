import type { Metadata } from "next";
import { Wallet } from "lucide-react";
import { ComingSoon } from "@/components/coming-soon";

export const metadata: Metadata = { title: "Transactions" };

export default function Page() {
  return <ComingSoon title="Transactions" icon={Wallet} phase={4} description="Suivez votre solde, vos gains en attente et demandez vos retraits vers Airtel Money ou Moov Money." />;
}
