import type { Metadata } from "next";
import { Contact, LegalPage, companyName } from "@/components/legal-page";
import { getLegalInfo } from "@/lib/legal";
import { SALE_HOLD_DAYS } from "@/lib/orders";

export const metadata: Metadata = { title: "Conditions de vente" };

export default async function SalesTermsPage() {
  const info = await getLegalInfo();
  return (
    <LegalPage
      title="Conditions de vente"
      updated="20 décembre 2026"
      intro={<>Ces conditions s&apos;appliquent à tout achat dans une boutique hébergée par SaDo, plateforme éditée par {companyName(info)}.</>}
      sections={[
        { title: "Qui vend ?", body: ["Le produit est vendu par la boutique dont le nom figure sur la page. SaDo héberge la boutique, encaisse le paiement pour le vendeur et livre les fichiers."] },
        { title: "Prix et paiement", body: [
          "Les prix sont en francs CFA (XAF). Les frais de paiement s'ajoutent au prix ; leur montant et le total à payer sont affichés avant de valider.",
          "Les moyens de paiement dépendent de votre pays. Hors zone franc CFA, la somme est débitée dans votre monnaie ou en dollars, au taux du jour, marge de change comprise dans les frais affichés.",
          "Par carte bancaire, vous payez sur la page sécurisée de notre prestataire : SaDo ne voit jamais votre numéro de carte.",
          "Par Mobile Money, vous recevez une demande sur votre téléphone et la confirmez avec votre code secret. Ne donnez jamais ce code à quelqu'un, SaDo ne vous le demandera pas.",
        ] },
        { title: "Livraison", body: [
          "Pour un produit numérique, la page d'accès s'ouvre dès que le paiement est confirmé. Gardez son adresse : elle est personnelle et vous permet de retrouver votre achat.",
          "Pour un service, le vendeur vous contacte avec les coordonnées indiquées dans la commande.",
        ] },
        { title: "Remboursement", body: [
          "Un produit numérique étant livré immédiatement, il n'est pas remboursé en cas de simple changement d'avis une fois l'accès ouvert.",
          <>Vous êtes remboursé si le produit n&apos;est pas livré, si le fichier est inutilisable, ou s&apos;il ne correspond pas à sa description, et que le vendeur ne règle pas le problème. Signalez-le dans les {SALE_HOLD_DAYS} jours : l&apos;argent n&apos;est pas encore versé au vendeur pendant ce délai.</>,
          "Contactez d'abord la boutique, avec la référence de votre commande. Sans réponse, écrivez à SaDo.",
          "Un montant débité deux fois pour la même commande est toujours remboursé.",
        ] },
        { title: "Utilisation des produits", body: ["Sauf mention contraire du vendeur, les produits sont destinés à votre usage personnel. Il est interdit de les revendre, de les partager publiquement ou de diffuser votre lien d'accès."] },
        { title: "Signaler un problème", body: [<>Contenu illégal, arnaque ou litige : contactez SaDo <Contact info={info} />.</>] },
        { title: "Droit applicable", body: ["Ces conditions sont soumises au droit tchadien. Nous cherchons d'abord une solution amiable ; à défaut, les tribunaux de N'Djamena sont compétents."] },
      ]}
    />
  );
}
