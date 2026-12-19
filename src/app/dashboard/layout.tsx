import { HelpBubble } from "@/components/help-bubble";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {/* Place libre en bas : la bulle ne recouvre jamais le dernier bouton. */}
      <div className="pb-16">{children}</div>
      <HelpBubble />
    </>
  );
}
