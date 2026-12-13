# SADO

Plateforme tchadienne de vente de produits digitaux (ebooks, formations, templates, services),
payés par Mobile Money.

## Démarrer en local

```powershell
npm install
copy .env.example .env      # puis remplir AUTH_SECRET avec une longue chaîne aléatoire
npx prisma db push          # crée la base SQLite prisma/dev.db
npm run dev
```

L'application tourne sur http://localhost:3000.

## Technique

- Next.js 16 (App Router, Server Actions), React 19, Tailwind CSS 4
- Prisma : SQLite en développement, PostgreSQL en production (changer `provider` dans `prisma/schema.prisma`)
- Sessions : cookie httpOnly signé (HMAC), voir `src/lib/session.ts`
- Montants : entiers en FCFA (XAF)

## Structure

- `src/app/page.tsx` : page d'accueil
- `src/app/(auth)` : inscription, connexion, déconnexion
- `src/app/dashboard` : espace vendeur (liste des boutiques, création, tableau de bord par boutique)
- `src/app/s/[slug]` : vitrine publique d'une boutique
- `src/lib` : accès base, session, garde d'accès, formatage

## Compte de test (développement uniquement)

Créé dans la base locale pendant les tests :

- E-mail : `vendeur.test@sado.test`
- Mot de passe : `Sado-9a615514b2bc`
