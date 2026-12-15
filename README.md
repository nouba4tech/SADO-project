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
   reçu par e-mail, de relance ni de « mot de passe oublié ».
7. **Déployer** : onglet **Deployments** → **Redeploy**. Le build crée les tables
   (`prisma migrate deploy`), puis compile le site.

Chaque `git push` sur `main` redéploie ensuite le site automatiquement.

### Devenir administrateur

Inscrivez-vous sur le site, puis, avec un `.env` local qui pointe vers la base du site :

```powershell
npm run make-admin -- votre@adresse.com
```

Le menu du compte affiche alors **Administration** (`/admin`) : retraits à traiter, boutiques, commission,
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
- Prisma + PostgreSQL (Neon)
- Fichiers : Vercel Blob, envoyés directement depuis le navigateur (`src/app/api/upload/route.ts`
  délivre un jeton limité au produit du vendeur). Couverture : 5 Mo, fichiers : 500 Mo.
- Sessions : cookie httpOnly signé (HMAC), voir `src/lib/session.ts`
- Montants : entiers en FCFA (XAF). Commission : `src/lib/commission.ts` (7 % par défaut,
  modifiable via la table `PlatformSetting`, clé `commission_percent`)

## Paiements (mode test)

Tant que l'agrégateur de paiement n'est pas branché (phase 6), le paiement est **simulé** :
aucun argent ne circule. Parcours : page produit → `/s/<boutique>/<produit>/checkout` →
`/pay/<jeton>` (paiement simulé) → `/access/<jeton>` (page d'accès de l'acheteur, téléchargements).

- Par sécurité, seul le **vendeur connecté** peut valider un paiement simulé sur sa propre boutique :
  un visiteur ne peut pas récupérer les fichiers gratuitement. Les produits gratuits restent
  accessibles à tous.
- Tout ce qui vient d'un paiement simulé est marqué `test` en base et porte une étiquette « Test ».
- Pour une démonstration ouverte à tous, ajouter `PAYMENT_SIMULATION_PUBLIC=true` dans Vercel.
- À la validation : la commande passe en `COMPLETED` et une transaction `SALE` est créée pour le
  vendeur (montant moins 7 %), retirable après 3 jours (`src/lib/orders.ts`).
- Les fichiers ne sont servis qu'après paiement, via `/access/<jeton>/download/<fichier>`.

### Brancher l'agrégateur (phase 6)

1. Lancer le paiement depuis `/pay/<jeton>` (`src/app/pay/[token]`).
2. À la confirmation de l'agrégateur (webhook vérifié), appeler `completeOrder(id, référence)` ou `failOrder(id)`.
   `completeOrder` peut être rappelé sans risque : la vente n'est créditée qu'une fois.
3. Seulement ensuite, mettre `PAYMENT_MODE=live` dans Vercel : la simulation est coupée, et l'argent fictif ne
   compte plus dans les soldes, les statistiques et les retraits.

Les retraits sont versés à la main : le vendeur demande, un administrateur envoie l'argent par Mobile Money
puis marque le retrait comme versé. Un refus rend le montant au solde.

## Structure

- `src/app/page.tsx` : page d'accueil
- `src/app/(auth)` : inscription, connexion, déconnexion
- `src/app/dashboard` : espace vendeur (liste des boutiques, création, tableau de bord par boutique)
- `src/app/dashboard/[storeId]/products` : produits (liste, création, édition par onglets)
- `src/app/s/[slug]` : vitrine publique d'une boutique ; `src/app/s/[slug]/[productSlug]` : page produit
- `src/app/s/[slug]/[productSlug]/checkout`, `src/app/pay`, `src/app/access` : commande, paiement, accès acheteur
- `src/app/admin` : administration SADO
- `src/app/api/cron/recovery` : paniers abandonnés et relances (planifié dans `vercel.json`)
- `src/app/api/track` : statistiques de visite
- `src/lib` : accès base, session, garde d'accès, commission, formatage
