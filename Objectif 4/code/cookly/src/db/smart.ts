// Data access for the v2 features (needs supabase/upgrade_v2.sql):
// nutrition, fridge expiry + anti-waste log, souk prices, heritage recipes, week plans.
import { addDays, isoDay, parseDay } from '@/lib/dates';
import { nutrition, type IngredientFacts, type Nutrition } from '@/lib/nutrition';
import { ingName, tr } from '@/lib/i18n';
import { getPref, setPref } from '@/lib/prefs';
import type { DB } from '@/lib/supabase';
import type { MealType } from '@/models';
import { ingredientId, rebuildShoppingList } from './repo';

function ok<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data;
}
const facts = (i: any): IngredientFacts => ({
  kcal: Number(i?.kcal ?? 0), protein: Number(i?.protein ?? 0), carbs: Number(i?.carbs ?? 0), fat: Number(i?.fat ?? 0),
  unitG: Number(i?.unit_g ?? 100), tags: (i?.tags ?? []) as string[],
});

/* ------------------------------------------------------------------ nutrition */
/** Nutrition per serving + diet flags for several recipes at once. */
export async function nutritionFor(db: DB, recipeIds: number[]): Promise<Map<number, Nutrition>> {
  if (!recipeIds.length) return new Map();
  const [recipes, lines] = await Promise.all([
    db.from('recipes').select('id, servings').in('id', recipeIds).then(ok),
    db.from('recipe_ingredients').select('recipe_id, quantity, unit, ingredients(kcal, protein, carbs, fat, unit_g, tags)').in('recipe_id', recipeIds).then(ok),
  ]);
  const by = new Map<number, any[]>();
  for (const l of (lines ?? []) as any[]) by.set(Number(l.recipe_id), [...(by.get(Number(l.recipe_id)) ?? []), l]);
  return new Map(((recipes ?? []) as any[]).map(r => [Number(r.id), nutrition(
    (by.get(Number(r.id)) ?? []).map(l => ({ quantity: l.quantity == null ? null : Number(l.quantity), unit: l.unit ?? '', facts: facts(l.ingredients) })),
    Number(r.servings),
  )]));
}

/* ------------------------------------------------------------------ fridge with expiry dates */
export type FridgeEntry = { ingredientId: number; key: string; name: string; color: string; expiresOn?: string; product?: string; price: number; packKg: number };
export const daysLeft = (iso?: string) => (iso ? Math.round((parseDay(iso).getTime() - parseDay(isoDay(new Date())).getTime()) / 86_400_000) : undefined);

export async function fridgeWithDates(db: DB, me: string): Promise<FridgeEntry[]> {
  const rows = ok(await db.from('fridge_items').select('expires_on, product, added_at, ingredients(id, key, name, color, price, pack_kg)').eq('user_id', me));
  return ((rows ?? []) as any[]).map(r => ({
    ingredientId: Number(r.ingredients.id), key: r.ingredients.key, name: r.ingredients.name, color: r.ingredients.color,
    expiresOn: r.expires_on ?? undefined, product: r.product ?? undefined, price: Number(r.ingredients.price), packKg: Number(r.ingredients.pack_kg ?? 0.5),
  })).sort((a, b) => (daysLeft(a.expiresOn) ?? 9999) - (daysLeft(b.expiresOn) ?? 9999) || a.name.localeCompare(b.name));
}

/** Add to the fridge with an expiry date (given, or the ingredient's usual shelf life). */
export async function addToFridgeDated(db: DB, me: string, name: string, opts: { expiresOn?: string; barcode?: string; product?: string } = {}) {
  const id = await ingredientId(db, name);
  const ing = ok(await db.from('ingredients').select('shelf_days').eq('id', id).single()) as any;
  const expires = opts.expiresOn ?? isoDay(addDays(new Date(), Number(ing?.shelf_days ?? 14)));
  ok(await db.from('fridge_items').upsert(
    { user_id: me, ingredient_id: id, expires_on: expires, barcode: opts.barcode ?? null, product: opts.product ?? null, added_at: new Date().toISOString() },
    { onConflict: 'user_id,ingredient_id' },
  ));
  return id;
}
export async function setExpiry(db: DB, me: string, ingredient: number, expiresOn: string | null) {
  ok(await db.from('fridge_items').update({ expires_on: expiresOn }).eq('user_id', me).eq('ingredient_id', ingredient));
}

/** An item leaves the fridge: eaten (saved!) or thrown away — both count in the anti-waste score. */
export async function leaveFridge(db: DB, me: string, item: FridgeEntry, outcome: 'USED' | 'WASTED') {
  ok(await db.from('fridge_items').delete().eq('user_id', me).eq('ingredient_id', item.ingredientId));
  ok(await db.from('waste_log').insert({ user_id: me, ingredient_id: item.ingredientId, name: item.name, outcome, value: item.price, kg: item.packKg }));
}

export type WasteStats = {
  savedValue: number; savedKg: number; wastedValue: number; wastedKg: number; used: number; wasted: number; score: number;
  weeks: { label: string; used: number; wasted: number }[]; recent: { name: string; outcome: 'USED' | 'WASTED'; at: string }[];
};
export async function wasteStats(db: DB, me: string): Promise<WasteStats> {
  const since = new Date(); since.setDate(since.getDate() - 27);
  const month = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  const rows = (ok(await db.from('waste_log').select('name, outcome, value, kg, at').eq('user_id', me).gte('at', new Date(Math.min(since.getTime(), month.getTime())).toISOString()).order('at', { ascending: false })) ?? []) as any[];
  const inMonth = rows.filter(r => new Date(r.at) >= month);
  const sum = (o: string, k: 'value' | 'kg') => inMonth.filter(r => r.outcome === o).reduce((a, r) => a + Number(r[k]), 0);
  const used = inMonth.filter(r => r.outcome === 'USED').length, wasted = inMonth.filter(r => r.outcome === 'WASTED').length;
  const weeks = [3, 2, 1, 0].map(w => {
    const from = addDays(new Date(), -7 * (w + 1) + 1), to = addDays(new Date(), -7 * w + 1);
    const inW = rows.filter(r => new Date(r.at) >= from && new Date(r.at) < to);
    return { label: w === 0 ? tr('waste.thisWeek') : tr('waste.weeksAgo', { n: w }), used: inW.filter(r => r.outcome === 'USED').length, wasted: inW.filter(r => r.outcome === 'WASTED').length };
  });
  return {
    savedValue: Math.round(sum('USED', 'value') * 10) / 10, savedKg: Math.round(sum('USED', 'kg') * 10) / 10,
    wastedValue: Math.round(sum('WASTED', 'value') * 10) / 10, wastedKg: Math.round(sum('WASTED', 'kg') * 10) / 10,
    used, wasted, score: used + wasted ? Math.round((used / (used + wasted)) * 100) : 100,
    weeks, recent: rows.slice(0, 8).map(r => ({ name: r.name, outcome: r.outcome, at: r.at })),
  };
}

/** Once a day: in-app notification for food that expires within 2 days. Returns those items. */
export async function expiryAlerts(db: DB, me: string) {
  const items = (await fridgeWithDates(db, me)).filter(i => { const d = daysLeft(i.expiresOn); return d !== undefined && d <= 2; });
  const key = `expiry_alert_${me}_${isoDay(new Date())}`;
  if (items.length && !(await getPref(key))) {
    await setPref(key, '1');
    const names = items.slice(0, 4).map(i => ingName(i.name)).join(', ');
    await db.from('notifications').insert({
      user_id: me, type: 'EXPIRY_ALERT', title: tr('notif.expiryTitle', { x: names }),
      body: tr('notif.expiryBody'), link: '/kitchen?tab=fridge',
    });
  }
  return items;
}

/* ------------------------------------------------------------------ souk prices */
export type SoukPrice = { ingredientId: number; key: string; name: string; pack: string; aisle: string; color: string; ref: number; live: number | null; reports: number; lastAt?: string; lastMarket?: string };
export async function soukPrices(db: DB): Promise<SoukPrice[]> {
  const rows = ok(await db.from('ingredient_prices').select('*').order('name')) as any[];
  return (rows ?? []).filter(r => r.key !== 'salt').map(r => ({
    ingredientId: Number(r.ingredient_id), key: r.key, name: r.name, pack: r.pack ?? '', aisle: r.aisle, color: r.color,
    ref: Number(r.ref_price), live: r.live_price == null ? null : Math.round(Number(r.live_price) * 100) / 100, reports: Number(r.n_reports),
    lastAt: r.last_report_at ?? undefined, lastMarket: r.last_market ?? undefined,
  }));
}
export async function reportPrice(db: DB, me: string, ingredient: number, market: string, price: number) {
  ok(await db.from('souk_prices').insert({ ingredient_id: ingredient, market: market.trim(), price, user_id: me }));
}
/** Live (community) price of ingredients, for the shopping list. Empty map if the upgrade is not installed. */
export async function livePrices(db: DB, ids: number[]): Promise<Map<number, number>> {
  if (!ids.length) return new Map();
  const res = await db.from('ingredient_prices').select('ingredient_id, live_price').in('ingredient_id', ids);
  if (res.error) return new Map();
  return new Map(((res.data ?? []) as any[]).filter(r => r.live_price != null).map(r => [Number(r.ingredient_id), Math.round(Number(r.live_price) * 100) / 100]));
}

/* ------------------------------------------------------------------ heritage */
export type HeritageRecipe = { id: number; title: string; origin: string; dish: string; tone: any; coverUri?: string; isFamily: boolean; ownerName: string };
export async function heritageRecipes(db: DB): Promise<HeritageRecipe[]> {
  const rows = ok(await db.from('recipe_cards').select('id, title, origin, owner_city, owner_name, dish, tone, cover_url, is_family').eq('visibility', 'PUBLIC'));
  return ((rows ?? []) as any[]).map(r => ({
    id: Number(r.id), title: r.title, origin: [r.origin, r.owner_city].filter(Boolean).join(' · '), dish: r.dish, tone: r.tone,
    coverUri: r.cover_url ?? undefined, isFamily: !!r.is_family, ownerName: r.owner_name,
  }));
}

/* ------------------------------------------------------------------ seasonal produce → recipes */
/** For each ingredient key, the recipes that use it. */
export async function recipesByIngredient(db: DB, keys: string[]): Promise<Map<string, Set<number>>> {
  const out = new Map<string, Set<number>>();
  if (!keys.length) return out;
  const rows = ok(await db.from('recipe_ingredients').select('recipe_id, ingredients!inner(key)').in('ingredients.key', keys)) as any[];
  for (const r of rows ?? []) {
    const k = r.ingredients.key as string;
    if (!out.has(k)) out.set(k, new Set());
    out.get(k)!.add(Number(r.recipe_id));
  }
  return out;
}

/* ------------------------------------------------------------------ apply a generated week */
export async function applyWeekPlan(db: DB, me: string, mondayIso: string, meals: { day: string; meal: MealType; recipeId: number; servings: number }[]) {
  const end = isoDay(addDays(parseDay(mondayIso), 6));
  ok(await db.from('meal_plan_entries').delete().eq('user_id', me).gte('day', mondayIso).lte('day', end));
  if (meals.length) ok(await db.from('meal_plan_entries').insert(meals.map(m => ({ user_id: me, recipe_id: m.recipeId, day: m.day, meal_type: m.meal, servings: m.servings }))));
  return rebuildShoppingList(db, me, mondayIso);
}

/** Ingredients of many recipes (for the planner's "reuse" score). */
export async function recipeIngredientIds(db: DB, ids: number[]) {
  if (!ids.length) return new Map<number, number[]>();
  const rows = ok(await db.from('recipe_ingredients').select('recipe_id, ingredient_id').in('recipe_id', ids)) as any[];
  const m = new Map<number, number[]>();
  for (const r of rows ?? []) m.set(Number(r.recipe_id), [...(m.get(Number(r.recipe_id)) ?? []), Number(r.ingredient_id)]);
  return m;
}
