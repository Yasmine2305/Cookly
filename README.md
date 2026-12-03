# Cookly 🍲

**Your kitchen, connected.** A Tunisian cooking app: keep family recipes alive, cook with what's already in your fridge, plan a budget week and find the nearest store.

Mobile project — SUP'COM, 2nd year (semester 1, period 2).

## Highlights

- **Cookbook & community** — create recipes (public / private / family recipes with their story), ratings, comments with photos, favourites, followers, notifications.
- **Smart kitchen** — fridge with expiry dates and anti-waste score, "what can I cook?" matching, barcode scanner (Open Food Facts), week planner and automatic shopping list.
- **Budget week** — a balanced, costed week of meals that fits a budget in TND, with nutrition per serving and diet filters.
- **Tunisian identity** — the whole app in English, French and Tunisian derja (Arabic script); Ramadan mode with real prayer times; heritage map of the 24 governorates; souk prices reported by the community; seasonal produce calendar with matching recipes.
- **Real map** — real food shops around you (OpenStreetMap) with routes (OSRM).
- **Cooking mode** — one step at a time, timers, screen kept awake.

## Repository

| Folder | Content |
|---|---|
| `Objectif 1/` | Pitch deck, installation manual, pitch script |
| `Objectif 2/` | Objective 2 deliverable |
| `Objectif 3/` | Use cases, wireframes & hi-fi mockups, clickable prototype |
| `Objectif 4/` | Class & sequence diagrams, **the app** (`code/cookly`) and the **Supabase backend** (`code/supabase`) |

## Run the app

Stack: Expo SDK 58 · Expo Router · TypeScript · Supabase (Auth, Postgres, Storage).

1. In Supabase → SQL Editor, run in order: `Objectif 4/code/supabase/schema.sql`, `upgrade_v2.sql`, then optionally `recipes_jazz.sql` and `seasonal_recipes.sql` (demo content).
2. In `Objectif 4/code/cookly`, copy `.env.example` to `.env.local` and paste your Supabase project URL and publishable key.
3. Start it:

```bash
cd "Objectif 4/code/cookly"
npm install
npx expo start
```

Press `w` for the web version, or scan the QR code with Expo Go. Demo account: the "Use the demo account" button on the sign-in screen.

More details in [`Objectif 4/code/cookly/README.md`](Objectif%204/code/cookly/README.md).

## Credits

Recipe photos: Wikimedia Commons contributors (see [`assets/recipes/CREDITS.md`](Objectif%204/code/cookly/assets/recipes/CREDITS.md)). Maps and shop data: © OpenStreetMap contributors. Product data: Open Food Facts. Prayer times: Aladhan API.
