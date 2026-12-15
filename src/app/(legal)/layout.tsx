import { LegalLinks } from "@/components/legal-links";
import { Logo } from "@/components/logo";

export default function LegalLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-white">
      <header className="mx-auto flex h-20 max-w-3xl items-center px-6">
        <Logo />
      </header>
      <main className="mx-auto max-w-3xl px-6 pb-16 pt-6">{children}</main>
      <footer className="border-t border-slate-100 px-6 py-8 text-center text-sm text-slate-500">
        <LegalLinks />
      </footer>
    </div>
  );
}
