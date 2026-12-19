import Image from "next/image";
import Link from "next/link";

// Logo complet (icône + "SaDo") ou icône seule.
export function Logo({ href = "/", iconOnly = false, className = "" }: { href?: string; iconOnly?: boolean; className?: string }) {
  return (
    <Link href={href} className={`inline-flex shrink-0 items-center gap-2 ${className}`} aria-label="SaDo, accueil">
      <Image src="/brand/sado-icon.png" alt="" width={36} height={36} priority />
      {!iconOnly && <span className="text-[26px] font-extrabold leading-none tracking-tight text-brand">SaDo</span>}
    </Link>
  );
}
