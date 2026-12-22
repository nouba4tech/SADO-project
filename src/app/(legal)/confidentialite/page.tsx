import type { Metadata } from "next";
import { Contact, LegalPage, companyName } from "@/components/legal-page";
import { getLegalInfo } from "@/lib/legal";

export const metadata: Metadata = { title: "Politique de confidentialité" };

export default async function PrivacyPage() {
  const info = await getLegalInfo();
  return (
    <LegalPage
      title="Politique de confidentialité"
      updated="20 décembre 2026"
      intro={<>Cette page explique quelles données {companyName(info)} traite, pourquoi, et quels sont vos droits, notamment au titre de la loi tchadienne n° 007/PR/2015 sur la protection des données à caractère personnel.</>}
      sections={[
        { title: "Données des vendeurs", body: [
          "Nom, adresse e-mail, mot de passe (enregistré sous forme illisible), informations de la boutique, numéro Mobile Money de retrait, ventes et retraits.",
          "Pour la sécurité : appareils connectés, adresses IP et journal des actions sensibles.",
          "Avant un retrait : photo de votre pièce d'identité, son numéro, vos date de naissance et nom, et deux selfies pris en direct. Ils servent uniquement à vérifier votre identité et à éviter la fraude. Un algorithme de reconnaissance faciale, exécuté sur les serveurs de SaDo sans aucun service extérieur, compare les visages et valide ou refuse le dossier ; l'équipe peut revoir chaque décision. Les photos sont chiffrées.",
        ] },
        { title: "Données des acheteurs", body: ["Prénom, nom, e-mail, téléphone, pays, commandes et avis. Elles servent à encaisser le paiement, livrer le produit et vous assister. Elles sont transmises au vendeur concerné. Si une commande n'est pas terminée, un seul e-mail de rappel peut être envoyé automatiquement."] },
        { title: "Données des visiteurs", body: ["Pages de boutique vues, pays estimé et site d'origine, rattachés à un numéro aléatoire. Ces statistiques servent au vendeur et ne contiennent ni votre nom ni votre adresse IP."] },
        { title: "Cookies", body: ["SaDo utilise ses propres cookies : connexion des vendeurs (30 jours), étape de double authentification (10 minutes), menu réduit ou non (1 an), numéro de visiteur (30 jours) et origine de la visite (7 jours). SaDo n'affiche aucune publicité.", "Un vendeur peut activer sur sa boutique les outils de mesure de Meta (Facebook, Instagram), Google Analytics ou TikTok. Dans ce cas, ces sociétés peuvent déposer leurs cookies et savoir que vous avez vu une page, commencé une commande ou acheté un produit de cette boutique, avec son montant. SaDo ne leur transmet ni votre nom, ni votre e-mail, ni votre téléphone, ni votre lien d'accès. Vous pouvez bloquer ces cookies dans votre navigateur."] },
        { title: "Qui reçoit les données ?", body: [
          "Uniquement les prestataires nécessaires au service : Vercel (hébergement du site et des fichiers), Neon (base de données), Resend ou Google (envoi des e-mails), ainsi que les prestataires de paiement (Monerails pour le Mobile Money, Moneroo pour la carte) et les opérateurs. Certains sont situés hors du Tchad.",
          "Lorsque vous choisissez un mot de passe, SaDo vérifie qu'il ne figure pas dans une fuite connue, sans jamais le transmettre. Les données ne sont jamais vendues.",
        ] },
        { title: "Durée de conservation", body: ["Compte et dossier d'identité : jusqu'à la suppression du compte ; les photos d'un dossier refusé sont effacées après 30 jours. Commandes et paiements : aussi longtemps que l'exigent la comptabilité et l'accès des acheteurs à leurs achats. Journal de sécurité : 1 an. Statistiques de visite : environ 2 ans. Appareils connectés : 30 jours après la connexion."] },
        { title: "Sécurité", body: ["Connexion chiffrée, mots de passe illisibles même pour nous, pièces d'identité chiffrées, double authentification, limitation des tentatives et accès restreints. Aucun système n'étant infaillible, nous prévenons les personnes concernées en cas de fuite de leurs données."] },
        { title: "Vos droits", body: [
          "Vous pouvez demander l'accès à vos données, leur correction, leur suppression, ou vous opposer à leur utilisation. Les vendeurs peuvent télécharger leurs données et supprimer leur compte depuis « Mon compte ».",
          <>Pour toute demande, contactez-nous <Contact info={info} />. Vous pouvez aussi saisir l&apos;autorité tchadienne compétente en matière de protection des données (ANSICE).</>,
        ] },
      ]}
    />
  );
}
