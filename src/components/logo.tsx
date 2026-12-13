import Image from "next/image";
import Link from "next/link";

// Logo complet (icône + "Sado") ou icône seule.
export function Logo({ href = "/", iconOnly = false, className = "" }: { href?: string; iconOnly?: boolean; className?: string }) {
  return (
    <Link href={href} className={`inline-flex shrink-0 items-center ${className}`} aria-label="SADO, accueil">
      {iconOnly ? (
        <Image src="/brand/sado-icon.png" alt="" width={36} height={36} priority />
      ) : (
        <Image src="/brand/sado-logo.png" alt="SADO" width={115} height={40} priority className="h-9 w-auto" />
      )}
    </Link>
  );
}
