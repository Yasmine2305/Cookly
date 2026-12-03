# Cookly 🍲

**Your kitchen, connected.** A Tunisian cooking app : keep family recipes alive, cook with what's already in your fridge, plan a budget week and find the nearest store.


## Highlights

- **Cookbook & community** : create recipes (public / private / family recipes with their story), ratings, comments with photos, favourites, followers, notifications.
- **Smart kitchen** : fridge with expiry dates and anti-waste score, "what can I cook?" matching, barcode scanner (Open Food Facts), week planner and automatic shopping list.
- **Budget week** : a balanced, costed week of meals that fits a budget in TND, with nutrition per serving and diet filters.
- **Tunisian identity** : the whole app in English, French and Tunisian derja (Arabic script); Ramadan mode with real prayer times; heritage map of the 24 governorates; souk prices reported by the community; seasonal produce calendar with matching recipes.
- **Real map** : real food shops around you (OpenStreetMap) with routes (OSRM).
- **Cooking mode** : one step at a time, timers, screen kept awake.

## Repository

| Folder | Content |
|---|---|
| `Final Version/code/cookly/` | The mobile app (frontend): Expo, React Native, TypeScript |
| `Final Version/code/supabase/` | The backend: SQL scripts for the tables, security rules, triggers and demo data |

## Installation

Stack: Expo SDK 58 · Expo Router · TypeScript · Supabase (Auth, Postgres, Storage).

You need [Node.js](https://nodejs.org) (LTS), a free [Supabase](https://supabase.com) account and, to test on a phone, the Expo Go app.

### 1. Backend (Supabase)

The backend runs on Supabase, so there is no server to start: you prepare the project once.

1. Create a project on Supabase.
2. Open **SQL Editor** and run these files from `Final Version/code/supabase/`, in this order:
   1. `schema.sql`: tables, security rules, triggers, photo storage and demo data
   2. `upgrade_v2.sql`: waste log, souk prices and other additions
   3. `recipes_jazz.sql` and `seasonal_recipes.sql` (optional): more demo recipes
3. For testing, turn off **Confirm email** in **Authentication → Sign In / Providers → Email**.
4. Copy the project URL and the publishable key from **Project Settings**.

A free Supabase project pauses when it is not used for a while. If the app cannot load its data, restore the project from the Supabase dashboard.

### 2. Frontend (Expo app)

1. In `Final Version/code/cookly`, copy `.env.example` to `.env.local` and paste the project URL and the publishable key.
2. Install and start:

```bash
cd "Final Version/code/cookly"
npm install
npx expo start
```

3. Press `w` for the web version, or scan the QR code with Expo Go (phone and computer on the same Wi-Fi).

Demo account: the "Use the demo account" button on the sign-in screen.

Checks: `npm run typecheck` and `npm run lint`.

### 3. Android APK

The `preview` profile in `eas.json` builds an installable APK with Expo's build service (free Expo account needed):

```bash
npx eas-cli login
npx eas-cli init
npx eas-cli env:push --environment preview --path .env.local
npx eas-cli build --platform android --profile preview
```

More details in [`Final Version/code/cookly/README.md`](Final%20Version/code/cookly/README.md).

## Credits

Recipe photos: Wikimedia Commons contributors (see [`assets/recipes/CREDITS.md`](Final%20Version/code/cookly/assets/recipes/CREDITS.md)). Maps and shop data: © OpenStreetMap contributors. Product data: Open Food Facts. Prayer times: Aladhan API.
