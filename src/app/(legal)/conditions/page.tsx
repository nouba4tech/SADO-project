import type { Metadata } from "next";
import { Contact, LegalPage, companyName } from "@/components/legal-page";
import { MIN_WITHDRAWAL } from "@/lib/balance";
import { formatPercent, getCommissionPercent } from "@/lib/commission";
import { formatFCFA } from "@/lib/format";
import { getLegalInfo } from "@/lib/legal";
import { SALE_HOLD_DAYS } from "@/lib/orders";

export const metadata: Metadata = { title: "Conditions d'utilisation" };

export default async function TermsPage() {
  const [info, percent] = await Promise.all([getLegalInfo(), getCommissionPercent()]);
  const name = companyName(info);
  return (
    <LegalPage
      title="Conditions d'utilisation"
      updated="20 décembre 2026"
      intro={<>Ces conditions s&apos;appliquent aux vendeurs qui ouvrent une boutique sur SaDo, plateforme éditée par {name}. Créer un compte vaut acceptation.</>}
      sections={[
        { title: "Le service", body: [
          "SaDo permet de créer une boutique en ligne, d'y vendre des produits numériques et des services, d'encaisser les paiements par Mobile Money ou carte bancaire et de livrer automatiquement les fichiers.",
          "Le vendeur est seul vendeur de ses produits. SaDo fournit l'outil, encaisse le paiement pour le compte du vendeur et lui reverse sa part.",
        ] },
        { title: "Le compte", body: [
          "Vous devez être majeur, ou représenter légalement une entreprise, et donner des informations exactes.",
          "Vous êtes responsable de votre mot de passe et de ce qui est fait depuis votre compte. Nous vous conseillons d'activer la double authentification. Prévenez-nous immédiatement en cas d'accès suspect.",
        ] },
        { title: "Commission et retraits", body: [
          <>SaDo retient {formatPercent(percent)} du montant de chaque vente payante. Le taux applicable est celui en vigueur au moment de la commande. Toute hausse est annoncée avant de s&apos;appliquer aux ventes suivantes.</>,
          "Les frais d'encaissement (Mobile Money ou carte) sont payés par le client, en plus du prix que vous fixez.",
          <>Le montant d&apos;une vente devient retirable {SALE_HOLD_DAYS} jours après le paiement. Le retrait minimum est de {formatFCFA(MIN_WITHDRAWAL)}, vers le numéro Mobile Money que vous avez enregistré. Vous êtes responsable de l&apos;exactitude de ce numéro.</>,
          "Si votre pays n'utilise pas le franc CFA, vous recevez votre monnaie au taux du jour, moins 3 % de frais de change. La somme est affichée avant de confirmer.",
          "Avant tout retrait, vous devez faire vérifier votre identité (pièce valide et selfie en direct). La vérification est automatique ; un dossier refusé peut être renvoyé avec de nouvelles photos. Chaque retrait est confirmé par un code reçu par e-mail.",
          "Vous restez responsable de vos impôts, taxes et déclarations.",
        ] },
        { title: "Contenus interdits", body: [
          "Il est interdit de vendre : des contenus dont vous n'avez pas les droits, des contenus illégaux, haineux, violents ou sexuels, des arnaques ou promesses de gains trompeuses, des données personnelles ou des accès volés, des logiciels malveillants, et tout produit interdit par la loi ou par nos prestataires de paiement.",
          "Vos descriptions doivent être honnêtes : le client doit savoir exactement ce qu'il achète.",
        ] },
        { title: "Vos obligations envers vos clients", body: [
          "Vous livrez ce que vous avez décrit, vous répondez aux demandes de vos clients et vous assumez les remboursements dus.",
          "Les coordonnées de vos clients ne servent qu'à traiter leurs commandes et à les assister. Vous ne pouvez ni les revendre ni leur envoyer de publicité sans leur accord.",
        ] },
        { title: "Suspension", body: [
          "SaDo peut suspendre une boutique ou bloquer ses retraits en cas de fraude, de contenu interdit, de plaintes répétées ou de demande d'une autorité. Le motif est affiché dans votre tableau de bord et vous pouvez le contester.",
          "Les sommes liées à des ventes frauduleuses ou contestées peuvent être retenues le temps de régler le litige, et servir à rembourser les clients.",
        ] },
        { title: "Vos contenus", body: ["Vous gardez tous les droits sur vos contenus. Vous autorisez SaDo à les héberger, les afficher et les livrer, uniquement pour faire fonctionner votre boutique."] },
        { title: "Disponibilité et responsabilité", body: [
          "Nous faisons notre possible pour que le service soit disponible, sans pouvoir garantir l'absence totale d'interruption, notamment chez les opérateurs Mobile Money. Gardez une copie de vos fichiers.",
          "SaDo n'est pas responsable du contenu des produits vendus par les vendeurs, ni des pertes indirectes.",
        ] },
        { title: "Fin du compte", body: ["Vous pouvez supprimer votre compte à tout moment depuis « Mon compte », après avoir retiré votre solde. Vos clients gardent l'accès à ce qu'ils ont acheté."] },
        { title: "Modifications, droit applicable et contact", body: [
          "Ces conditions peuvent évoluer. Les changements importants sont annoncés aux vendeurs avant de s'appliquer.",
          "Elles sont soumises au droit tchadien. En cas de désaccord, nous cherchons d'abord une solution amiable ; à défaut, les tribunaux de N'Djamena sont compétents.",
          <>Vous pouvez nous joindre <Contact info={info} />.</>,
        ] },
      ]}
    />
  );
}
