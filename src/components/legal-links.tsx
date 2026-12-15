import Link from "next/link";

// Liens légaux de bas de page.
export function LegalLinks({ buyer }: { buyer?: boolean }) {
  const links = [
    buyer ? { href: "/conditions-de-vente", label: "Conditions de vente" } : { href: "/conditions", label: "Conditions d'utilisation" },
    { href: "/confidentialite", label: "Confidentialité" },
    { href: "/mentions-legales", label: "Mentions légales" },
  ];
  return (
    <nav aria-label="Informations légales" className="mt-3 flex flex-wrap justify-center gap-x-5 gap-y-1 text-xs sm:mt-2">
      {links.map((l) => (
        <Link key={l.href} href={l.href} className="hover:text-ink hover:underline">{l.label}</Link>
      ))}
    </nav>
  );
}
