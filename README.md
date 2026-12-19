# SADO

Plateforme tchadienne de vente de produits digitaux (ebooks, formations, templates, services),
payés par Mobile Money. SADO prélève 7 % sur chaque vente.

## Mettre en ligne sur Vercel

1. **Importer le projet** : sur [vercel.com/new](https://vercel.com/new), connectez votre compte GitHub
   et importez le dépôt `nouba4tech/SADO-project`. Ne lancez pas encore le déploiement si Vercel
   le propose : il faut d'abord la base de données (étape 2). S'il est déjà parti et a échoué, c'est normal.
2. **Créer la base** : dans le projet Vercel, onglet **Storage** → **Create Database** → **Neon**
   (offre gratuite), région la plus proche (Europe, par exemple Francfort), puis **Connect** au projet.
   Vercel ajoute automatiquement `DATABASE_URL` et `DATABASE_URL_UNPOOLED`.
3. **Ajouter la clé secrète** : onglet **Settings** → **Environment Variables** → ajouter
   `AUTH_SECRET` avec une longue chaîne aléatoire. Pour en générer une :

   ```powershell
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```

4. **Créer le stockage de fichiers** (images et fichiers des produits) : onglet **Storage** →
   **Create Database** → **Blob**, accès **Public**, puis **Connect** au projet.
   Vercel ajoute automatiquement `BLOB_READ_WRITE_TOKEN`.
5. **Relances automatiques** : ajouter `CRON_SECRET` (longue chaîne aléatoire). Chaque matin, SADO classe les
   commandes non payées en paniers abandonnés et relance les clients par e-mail.
6. **E-mails** (facultatif mais conseillé) : créer un compte sur [resend.com](https://resend.com), vérifier votre
   domaine, puis ajouter `RESEND_API_KEY` et `EMAIL_FROM` (ex : `SADO <bonjour@votre-domaine.td>`). Sans cela, pas de
   reçu par e-mail, de relance, de « mot de passe oublié », de code par e-mail ni d'alerte de sécurité.

   **Sans nom de domaine, avec Gmail** : activer la validation en deux étapes du compte Google, créer un
   [mot de passe d'application](https://myaccount.google.com/apppasswords), puis ajouter `SMTP_USER` (l'adresse Gmail) et
   `SMTP_PASSWORD` (le mot de passe d'application, jamais le mot de passe habituel).

   Dès que l'un des deux moyens est configuré, un code à 6 chiffres est envoyé par e-mail et exigé **à chaque
   connexion**. Si l'envoi tombe en panne, personne ne peut entrer : retirer ces variables lève l'exigence.
7. **Déployer** : onglet **Deployments** → **Redeploy**. Le build crée les tables
   (`prisma migrate deploy`), puis compile le site.

Chaque `git push` sur `main` redéploie ensuite le site automatiquement.

### Devenir administrateur

Inscrivez-vous sur le site, puis, avec un `.env` local qui pointe vers la base du site :

```powershell
npm run make-admin -- votre@adresse.com
```

La double authentification est obligatoire pour les administrateurs : SADO la demande au premier accès.
Téléphone et codes de secours perdus : `npm run make-admin -- votre@adresse.com --reset-2fa`.

Le menu du compte affiche alors **Administration** (`/admin`) : suivi des retraits, boutiques, commission, marge,
état des services.

## Développer en local

1. Copier `.env.example` en `.env`.
2. Dans Neon (console.neon.tech, ou via Vercel → Storage → votre base → **.env.local**), copier les
   deux adresses `DATABASE_URL` et `DATABASE_URL_UNPOOLED` dans `.env`. Idéalement, créez une
   branche Neon `dev` pour ne pas toucher aux données réelles.
3. Remplir `AUTH_SECRET` (commande ci-dessus).
4. Pour envoyer des images et des fichiers en local, copier aussi `BLOB_READ_WRITE_TOKEN`
   (Vercel → Storage → votre store Blob → **.env.local**). Sans lui, tout marche sauf les envois.
5. Lancer :

```powershell
npm install
npx prisma migrate deploy
npm run dev
```

L'application tourne sur http://localhost:3000.

## Modifier la base de données

Après un changement dans `prisma/schema.prisma` :

```powershell
npx prisma migrate dev --name description-du-changement
```

Cela crée un fichier dans `prisma/migrations/`, à committer. Vercel l'applique au déploiement suivant.

## Technique

- Next.js 16 (App Router, Server Actions), React 19, Tailwind CSS 4
- Anciens téléphones (Chrome 80, iOS 13) : `browserslist`, `postcss.config.mjs`, `postcss-defaults.cjs` et `public/compat.js`
- Prisma + PostgreSQL (Neon)
- Fichiers : Vercel Blob, envoyés directement depuis le navigateur (`src/app/api/upload/route.ts`
  délivre un jeton limité au produit du vendeur). Couverture : 5 Mo, fichiers : 500 Mo.
- Sessions : jeton aléatoire en cookie httpOnly, empreinte en base, révocable (`src/lib/session.ts`)
- Montants : entiers en FCFA (XAF). Commission : `src/lib/commission.ts` (7 % par défaut,
  modifiable via la table `PlatformSetting`, clé `commission_percent`)

## Paiements

Paiements et retraits sont automatiques, via [Monerails](https://docs.monerails.com) (Airtel Money et Moov Money au Tchad).
Une seule variable décide du mode :

| `MONERAILS_API_KEY` | Mode | Effet |
| --- | --- | --- |
| absente | simulation | aucun argent ; seul le vendeur connecté peut simuler un paiement sur sa boutique |
| `mr_test_…` | bac à sable | vraies requêtes, argent fictif ; réservé au vendeur connecté |
| `mr_live_…` | réel | les clients paient, les vendeurs sont versés ; l'argent fictif ne compte plus |

La clé réelle doit être créée par un membre Owner, Finance ou Approver, sinon les versements sont refusés.

- **Paiement** : la commande envoie la demande sur le téléphone du client, `/pay/<jeton>` suit le résultat, puis ouvre
  `/access/<jeton>`. En cas d'échec, le client réessaie, avec un autre numéro s'il veut.
- **Confirmation** : le webhook `/api/payments/monerails` s'enregistre tout seul au premier paiement. Il ne sert que de
  signal : le statut, le montant et la référence sont toujours relus auprès du prestataire avant de livrer.
- **Retrait** : versé dès la demande. Versement refusé : le montant revient au solde. Solde du prestataire insuffisant :
  nouvel essai chaque jour, ou tout de suite depuis `/admin/withdrawals`.
- Une vente crée une transaction `SALE` (montant moins la commission), retirable après 3 jours.
- L'argent fictif est marqué `test` et n'est jamais versé en mode réel.
- `PAYMENT_SIMULATION_PUBLIC=true` ouvre les paiements fictifs à tous les visiteurs (démonstration).

**Frais relevés au Tchad** : encaissement 7 % (Airtel) ou 5 % (Moov), versement 3,5 %. Avec 7 % de commission, SADO perd
de l'argent ; l'équilibre est vers 10,1 % (Airtel) et 8,2 % (Moov). `/admin` affiche la marge nette.

Le code propre au prestataire est dans `src/lib/monerails.ts` ; la logique est dans `gateway.ts` et `withdrawals.ts`.

## Sécurité

- **Connexion** : mot de passe puis code par e-mail, ou double authentification par application ou par e-mail, 10 codes de secours, tentatives limitées
  (`src/lib/rate-limit.ts`), mots de passe divulgués refusés, alerte e-mail sur nouvel appareil.
- **Compte** (`/dashboard/account`) : appareils connectés, journal, export des données, suppression du compte.
- **Actions sensibles** (retrait, numéro de retrait, e-mail, double authentification, commission) : le mot de passe est
  redemandé s'il date de plus de 15 minutes (`requireFreshAuth` dans `src/lib/auth.ts`).
- **Navigateur** : CSP avec jeton par requête (`src/proxy.ts`), autres en-têtes dans `next.config.ts`. Tout nouveau
  service externe appelé depuis le navigateur doit être ajouté à la CSP.
- **Modération** : `/admin/stores` permet de suspendre une boutique (vitrine, ventes et retraits bloqués).
- `AUTH_SECRET` chiffre aussi les clés des applications d'authentification : le changer oblige ces comptes à utiliser un
  code de secours, puis à réactiver la double authentification. Les codes de secours en dépendent également : prévoyez
  `--reset-2fa` pour les administrateurs.
- **Limite connue** : le stockage Vercel Blob est public. L'adresse d'un fichier est impossible à deviner et n'est donnée
  qu'après achat, mais un acheteur peut la partager.

Textes légaux : `src/app/(legal)`. L'identité de l'entreprise se saisit dans `/admin`.

## Structure

- `src/app/page.tsx` : page d'accueil
- `src/app/(auth)` : inscription, connexion, déconnexion
- `src/app/dashboard` : « Vos boutiques », point d’entrée après la connexion
- `src/app/dashboard/[storeId]/products` : produits (liste, assistant de création en 4 étapes, fiche à 4 onglets)
- `src/app/dashboard/[storeId]/settings` : paramètres (généraux, boutique, adresse, pixels, retrait)
- `src/app/api/pixel` : page isolée qui charge les pixels Meta, Google et TikTok des vendeurs, jamais sur les pages elles-mêmes
- `src/app/s/[slug]` : vitrine publique d'une boutique ; `src/app/s/[slug]/[productSlug]` : page produit
- `src/app/s/[slug]/[productSlug]/checkout`, `src/app/pay`, `src/app/access` : commande, paiement, accès acheteur
- `src/app/admin` : administration SADO
- `src/app/api/cron/recovery` : paniers abandonnés et relances (planifié dans `vercel.json`)
- `src/app/api/track` : statistiques de visite
- `src/lib` : accès base, session, garde d'accès, commission, formatage
