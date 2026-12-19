import type { Metadata } from "next";
import { LegalPage, companyName } from "@/components/legal-page";
import { LEGAL_FIELDS, getLegalInfo } from "@/lib/legal";

export const metadata: Metadata = { title: "Mentions légales" };

export default async function LegalNoticePage() {
  const info = await getLegalInfo();
  const known = LEGAL_FIELDS.filter((f) => info[f.id]);
  return (
    <LegalPage
      title="Mentions légales"
      updated="15 décembre 2026"
      intro="Informations sur l'éditeur et l'hébergeur du site."
      sections={[
        { title: "Éditeur", body: known.length > 0 ? known.map((f) => <span key={f.id}><strong>{f.label}</strong> : {info[f.id]}</span>) : ["SaDo. Les informations d'enregistrement de l'entreprise seront publiées ici."] },
        { title: "Hébergeur", body: ["Vercel Inc., États-Unis, vercel.com. Base de données : Neon."] },
        { title: "Propriété intellectuelle", body: [<>La marque, le logo et l&apos;interface appartiennent à {companyName(info)}. Les produits et contenus des boutiques appartiennent à leurs vendeurs.</>] },
        { title: "Signalement", body: ["Pour signaler un contenu illégal ou portant atteinte à vos droits, indiquez l'adresse de la page et le motif aux coordonnées ci-dessus."] },
      ]}
    />
  );
}
