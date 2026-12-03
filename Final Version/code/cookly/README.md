# Cookly — app mobile (Expo + Supabase)

**Frontend:** Expo SDK 58 · Expo Router · TypeScript (Android, iPhone, web).
**Backend:** Supabase — authentication (comptes), base PostgreSQL, stockage des photos, règles de sécurité (RLS) et triggers de notifications.

## 1. Préparer Supabase (une seule fois)

1. Supabase → **SQL Editor** → **New query** → coller tout `../supabase/schema.sql` → **Run**.
   Le script crée les tables, la sécurité, le dossier photos et les données de démo (8 recettes, 7 cuisiniers, le compte démo de Karim).
2. Faire de même avec `../supabase/upgrade_v2.sql` (anti-gaspillage, prix du souk). Facultatif : `recipes_jazz.sql` et `seasonal_recipes.sql` (plus de recettes).
3. Conseillé pour les tests : **Authentication → Sign In / Providers → Email** → décocher **Confirm email**.

## 2. Lancer l'app

`.env.local` contient l'URL du projet et la clé publique (modèle : `.env.example`).

```powershell
npm install
npx expo start
```

- `w` → version web
- QR code → téléphone avec **Expo Go** (même Wi-Fi)

Compte démo : bouton **« Use the demo account »** (karim@cookly.tn).

## Architecture

| Couche | Où | Rôle |
|---|---|---|
| Écrans | `src/app/` | les 14 écrans du prototype |
| Composants | `src/components/` | icônes, illustrations, kit d'interface |
| Session | `src/lib/app.tsx` | Supabase Auth, thème, taille du texte, toasts |
| Accès aux données | `src/db/repo.ts` | une fonction par opération des diagrammes de séquence, appels Supabase |
| Client | `src/lib/supabase.ts` | connexion au projet (session gardée sur l'appareil) |
| Carte & magasins | `src/lib/places.ts`, `src/components/StoreMap.tsx`, `LiveMap` | position GPS réelle, vrais magasins OpenStreetMap, itinéraire routier réel (OSRM), carte Leaflet |
| Backend | `../supabase/schema.sql` | tables, vue `recipe_cards`, RLS, triggers, bucket photos, données de démo |

Côté serveur (dans Supabase) :
- **Nouveau compte** → trigger `handle_new_user` : crée le profil + un frigo et une semaine de départ.
- **Commentaire / note / abonnement** → triggers `notify_on_*` : notifient l'auteur (SD3).
- **RLS** : recettes privées invisibles des autres, chacun ne modifie que ses données, un admin peut supprimer un commentaire.

Vérifications : `npx tsc --noEmit` et `npx eslint src`.

### Carte « Where to buy »
- **Position** : GPS du téléphone (`expo-location`) ; si la localisation est refusée, l'adresse du profil est utilisée (un bandeau le signale).
- **Magasins** : vrais commerces alimentaires d'OpenStreetMap (Overpass API, repli automatique sur Nominatim), avec leurs horaires quand ils sont publiés. Les données d'une zone sont gardées 6 h sur l'appareil.
- **Itinéraire** : trajet réel sur les routes (OSRM) — à pied sous 1,5 km, en voiture au-delà — puis « Directions in Google Maps » pour le guidage.
- **Carte** : Leaflet + tuiles OpenStreetMap (WebView sur téléphone, iframe sur le web). Aucune clé d'API.
- La table `stores` de `schema.sql` (5 magasins de démo) n'est plus utilisée par l'app.

## Cookly v2 — fonctionnalités avancées

### Installation (une seule fois)
1. **Base de données** : Supabase → SQL Editor → coller `../supabase/upgrade_v2.sql` → Run (après `schema.sql`). Ajoute nutrition, dates de péremption, journal anti-gaspi, prix du souk, 3 recettes et des données de démo. Le script peut être relancé sans risque.

### Ce qui est nouveau
| Fonction | Où | Détails |
|---|---|---|
| 3 langues | `lib/i18n.ts` | toute l'app en anglais / français / derja tunisienne (écriture arabe, texte de droite à gauche), choix dans *Moi* — y compris erreurs, dates, catégories, rayons, unités et ingrédients |
| Recherche derja | `lib/derja.ts` | « ma9rouna », « 3ejja », « kosksi », « مقرونة » trouvent les bons plats |
| Mode Ramadan | `app/ramadan.tsx`, `lib/prayer.ts` | horaires réels (API Aladhan, méthode Tunisie), compte à rebours iftar/shour, table de l'iftar |
| Carte du terroir | `app/heritage.tsx`, `data/tunisia.ts` | 24 gouvernorats, plats emblématiques, recettes de famille de chaque région |
| De saison | `app/seasons.tsx` | calendrier des fruits et légumes tunisiens |
| Prix du souk | `app/souk.tsx` | prix signalés par la communauté (médiane 30 j), utilisés par la liste de courses |
| Scanner | `app/scan.tsx` | code-barres (caméra sur téléphone, saisie partout) → Open Food Facts → frigo avec date |
| Anti-gaspi | frigo + `app/waste.tsx` | dates de péremption, alertes, recettes qui sauvent, score « nourriture sauvée » |
| Semaine budget | `app/budget.tsx`, `lib/budget.ts` | budget en DT + personnes + régime → semaine équilibrée, ingrédients réutilisés, planning + courses en 1 clic |
| Nutrition | `lib/nutrition.ts` | kcal / protéines / glucides / lipides par portion, badges végétarien / sans gluten, allergènes, filtres de recherche |

