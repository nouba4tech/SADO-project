import { MessageCircle } from "lucide-react";

// Assistance SADO sur WhatsApp. Absente des boutiques : là, le client contacte le vendeur.
const SUPPORT_WHATSAPP = "23563704218";

export function HelpBubble() {
  return (
    <a
      href={`https://wa.me/${SUPPORT_WHATSAPP}?text=${encodeURIComponent("Bonjour, j'ai besoin d'aide sur SADO.")}`}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Aide sur WhatsApp"
      title="Aide sur WhatsApp"
      className="fixed bottom-5 right-5 z-20 grid h-14 w-14 place-items-center rounded-full bg-emerald-600 text-white shadow-lg transition hover:bg-emerald-700 focus-visible:ring-4 focus-visible:ring-emerald-200 print:hidden"
    >
      <MessageCircle size={26} />
    </a>
  );
}
