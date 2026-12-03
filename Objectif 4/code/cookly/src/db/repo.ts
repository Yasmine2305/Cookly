// Data access on Supabase — one function per operation of the class / sequence diagrams.
// Row Level Security (supabase/schema.sql) decides what each member may read or write;
// notifications to other members are created by database triggers (SD3).
import { addDays, isoDay, parseDay } from '@/lib/dates';
import { searchTerms } from '@/lib/derja';
import { getPref, setPref } from '@/lib/prefs';
import type { DB } from '@/lib/supabase';
import type {
  Category, Comment, FridgeItem, MealType, Notification, NotificationType, PlanEntry, Recipe, RecipeCard, RecipeDraft,
  RecipeMatch, ShoppingItem, User, Visibility,
} from '@/models';

const num = (v: string) => Number(String(v).replace(',', '.'));
function ok<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data;
}
/** Characters PostgREST filters treat as syntax are dropped from free text. */
const clean = (s: string) => s.trim().replace(/[%_,().*\\]/g, ' ').replace(/\s+/g, ' ');

/* ------------------------------------------------------------------ device preferences */
export const getSetting = (_db: DB, key: string) => getPref(key);
export const setSetting = (_db: DB, key: string, value: string | null) => setPref(key, value);

/* ------------------------------------------------------------------ files (Supabase Storage) */
export async function uploadFile(db: DB, me: string, uri: string, folder: 'covers' | 'comments') {
  if (/^(https?|cookly):/.test(uri)) return uri; // already uploaded, or a photo bundled with the app
  const res = await fetch(uri);
  const blob = await res.arrayBuffer();
  // web pickers give data:/blob: URIs (type in the header), phones give file:// paths (type in the extension)
  const header = res.headers.get('content-type') ?? uri.match(/^data:(image\/[a-z+]+)/i)?.[1] ?? '';
  const type = (header.match(/^image\/(png|webp|gif|jpe?g)/i)?.[1] ?? uri.match(/\.(png|webp|gif|jpe?g)(\?|$)/i)?.[1] ?? 'jpeg').toLowerCase().replace('jpg', 'jpeg');
  const contentType = `image/${type}`;
  const path = `${me}/${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${type === 'jpeg' ? 'jpg' : type}`;
  ok(await db.storage.from('recipes').upload(path, blob, { contentType }));
  return db.storage.from('recipes').getPublicUrl(path).data.publicUrl;
}

/* ------------------------------------------------------------------ profiles */
function toUser(p: any, email = ''): User {
  return {
    id: p.id, username: p.username, email, displayName: p.display_name, city: p.city ?? undefined, bio: p.bio ?? undefined,
    color: p.color, role: p.role, createdAt: p.created_at, alerts: !!p.alerts,
    home: { lat: Number(p.home_lat), lng: Number(p.home_lng), label: p.home_label },
  };
}
export async function getUser(db: DB, id: string, email = ''): Promise<User | null> {
  const p = ok(await db.from('profiles').select('*').eq('id', id).maybeSingle());
  return p ? toUser(p, email) : null;
}
export async function usernameTaken(db: DB, username: string) {
  const r = ok(await db.from('profiles').select('id').eq('username', username.trim().toLowerCase()).maybeSingle());
  return !!r;
}
export async function updateProfile(db: DB, me: string, p: { displayName: string; city: string; bio: string }) {
  ok(await db.from('profiles').update({ display_name: p.displayName.trim(), city: p.city.trim() || null, bio: p.bio.trim() || null }).eq('id', me));
}
export async function setAlerts(db: DB, me: string, on: boolean) {
  ok(await db.from('profiles').update({ alerts: on }).eq('id', me));
}
export async function profileStats(db: DB, id: string) {
  const count = async (q: PromiseLike<{ count: number | null; error: any }>) => { const r = await q; if (r.error) throw new Error(r.error.message); return r.count ?? 0; };
  const [recipes, followers, following, favorites] = await Promise.all([
    count(db.from('recipes').select('id', { count: 'exact', head: true }).eq('owner_id', id)),
    count(db.from('follows').select('follower_id', { count: 'exact', head: true }).eq('followee_id', id)),
    count(db.from('follows').select('followee_id', { count: 'exact', head: true }).eq('follower_id', id)),
    count(db.from('favorites').select('recipe_id', { count: 'exact', head: true }).eq('user_id', id)),
  ]);
  return { recipes, followers, following, favorites };
}

/* ------------------------------------------------------------------ recipes */
function toCard(r: any): RecipeCard {
  const count = Number(r.base_count) + Number(r.n_r);
  const rating = count ? (Number(r.base_rating) * Number(r.base_count) + Number(r.s_r)) / count : 0;
  return {
    id: Number(r.id), ownerId: r.owner_id, ownerName: r.owner_name, title: r.title, categoryId: r.category_id ?? undefined,
    category: r.category ?? undefined, categoryTone: r.category_tone ?? undefined, timeMin: r.time_min, cost: Number(r.cost),
    difficulty: r.difficulty, visibility: r.visibility, isFamily: !!r.is_family, dish: r.dish, tone: r.tone,
    coverUri: r.cover_url ?? undefined, rating: Math.round(rating * 10) / 10, ratingCount: count, createdAt: r.created_at, isFav: !!r.is_fav,
  };
}

export type RecipeQuery = {
  q?: string; categoryId?: number; maxTime?: number; maxCost?: number; sort?: 'rating' | 'new' | 'time';
  ownerId?: string; favoritesOnly?: boolean; familyOnly?: boolean; visibility?: Visibility; limit?: number; publicOnly?: boolean;
};

/** Public feed + my own recipes (row level security hides other members' private recipes). */
export async function listRecipes(db: DB, _me: string | null, f: RecipeQuery = {}): Promise<RecipeCard[]> {
  let q = db.from('recipe_cards').select('*');
  if (f.publicOnly) q = q.eq('visibility', 'PUBLIC');
  // derja / French / Arabic spellings of a dish all match (ma9rouna → pasta, 3ejja → ojja…)
  const terms = f.q ? searchTerms(f.q).map(clean).filter(Boolean) : [];
  if (terms.length) q = q.or(terms.flatMap(term => ['title', 'owner_name', 'category', 'ingredient_text', 'description', 'origin'].map(c => `${c}.ilike.*${term}*`)).join(','));
  if (f.categoryId) q = q.eq('category_id', f.categoryId);
  if (f.maxTime) q = q.lte('time_min', f.maxTime);
  if (f.maxCost) q = q.lte('cost', f.maxCost);
  if (f.ownerId) q = q.eq('owner_id', f.ownerId);
  if (f.favoritesOnly) q = q.eq('is_fav', true);
  if (f.familyOnly) q = q.eq('is_family', true);
  if (f.visibility) q = q.eq('visibility', f.visibility);
  let cards = (ok(await q.order('created_at', { ascending: false })) ?? []).map(toCard);
  if (f.sort === 'rating') cards.sort((a, b) => b.rating - a.rating || b.ratingCount - a.ratingCount);
  if (f.sort === 'time') cards.sort((a, b) => a.timeMin - b.timeMin);
  if (f.limit) cards = cards.slice(0, f.limit);
  return cards;
}

/** The member's cookbook: their own recipes + the ones they saved. */
export async function cookbook(db: DB, me: string): Promise<RecipeCard[]> {
  const rows = ok(await db.from('recipe_cards').select('*').or(`owner_id.eq.${me},is_fav.eq.true`).order('created_at', { ascending: false }));
  return (rows ?? []).map(toCard);
}

async function fridgeIds(db: DB, me: string | null) {
  if (!me) return new Set<number>();
  const rows = ok(await db.from('fridge_items').select('ingredient_id').eq('user_id', me));
  return new Set((rows ?? []).map(r => Number(r.ingredient_id)));
}

export async function getRecipe(db: DB, id: number, me: string | null): Promise<Recipe | null> {
  const r = ok(await db.from('recipe_cards').select('*').eq('id', id).maybeSingle());
  if (!r) return null;
  const [lines, steps, fam, have, follow, mine] = await Promise.all([
    db.from('recipe_ingredients').select('ingredient_id, label, quantity, unit, position, ingredients(key)').eq('recipe_id', id).order('position').then(ok),
    db.from('steps').select('*').eq('recipe_id', id).order('position').then(ok),
    db.from('family_stories').select('*').eq('recipe_id', id).maybeSingle().then(ok),
    fridgeIds(db, me),
    me ? db.from('follows').select('since').eq('follower_id', me).eq('followee_id', r.owner_id).maybeSingle().then(ok) : Promise.resolve(null),
    me ? db.from('ratings').select('stars').eq('user_id', me).eq('recipe_id', id).maybeSingle().then(ok) : Promise.resolve(null),
  ]);
  return {
    ...toCard(r),
    description: r.description ?? undefined, origin: r.origin ?? undefined, servings: r.servings,
    ownerColor: r.owner_color, ownerCity: r.owner_city ?? undefined, isFollowing: !!follow, myRating: (mine as any)?.stars ?? 0,
    ingredients: (lines ?? []).map((l: any) => ({
      ingredientId: Number(l.ingredient_id), key: l.ingredients?.key ?? '', label: l.label, quantity: l.quantity == null ? null : Number(l.quantity),
      unit: l.unit, position: l.position, inFridge: have.has(Number(l.ingredient_id)),
    })),
    steps: (steps ?? []).map((s: any) => ({ position: s.position, instruction: s.instruction, timerSec: s.timer_sec })),
    family: fam ? { cookName: (fam as any).cook_name, story: (fam as any).story, region: (fam as any).region ?? undefined } : undefined,
  };
}

export async function categories(db: DB): Promise<Category[]> {
  return ok(await db.from('categories').select('id, name, tone').order('id')) as Category[];
}

/** Find an ingredient by its normalised name, creating it if needed. */
export async function ingredientId(db: DB, name: string): Promise<number> {
  const key = name.trim().toLowerCase().replace(/\s+/g, ' ');
  const found = ok(await db.from('ingredients').select('id').or(`key.eq.${clean(key)},name.ilike.${clean(key)}`).limit(1).maybeSingle());
  if (found) return Number(found.id);
  const display = key.charAt(0).toUpperCase() + key.slice(1);
  const ins = await db.from('ingredients').insert({ key, name: display }).select('id').single();
  if (ins.error) { // created at the same moment by someone else
    const again = ok(await db.from('ingredients').select('id').eq('key', key).single());
    return Number(again!.id);
  }
  return Number(ins.data.id);
}

const DISH_BY_CATEGORY: Record<string, string> = { Tunisian: 'couscous', Quick: 'pasta', Budget: 'lentil', Vegetarian: 'mechouia', Desserts: 'makroudh', Breakfast: 'lablabi' };

/** SD2 — upload the cover, save the recipe, then its ingredients, steps and family story. */
export async function saveRecipe(db: DB, me: string, d: RecipeDraft, editId?: number): Promise<number> {
  const cat = d.categoryId ? ok(await db.from('categories').select('name, tone').eq('id', d.categoryId).maybeSingle()) : null;
  const coverUrl = d.coverUri ? await uploadFile(db, me, d.coverUri, 'covers') : null;
  const row = {
    category_id: d.categoryId ?? null, title: d.title.trim(), description: d.description.trim() || null,
    time_min: Math.round(num(d.timeMin)), servings: Math.round(num(d.servings)), difficulty: d.difficulty, visibility: d.visibility,
    is_family: d.isFamily, cost: num(d.cost) || 0, cover_url: coverUrl, origin: d.isFamily ? d.region.trim() || null : null,
  };
  let id = editId ?? 0;
  if (editId) {
    ok(await db.from('recipes').update(row).eq('id', editId).eq('owner_id', me));
    await Promise.all([
      db.from('recipe_ingredients').delete().eq('recipe_id', editId).then(ok),
      db.from('steps').delete().eq('recipe_id', editId).then(ok),
      db.from('family_stories').delete().eq('recipe_id', editId).then(ok),
    ]);
  } else {
    const ins = ok(await db.from('recipes').insert({
      ...row, owner_id: me, dish: DISH_BY_CATEGORY[cat?.name ?? ''] ?? 'lentil', tone: cat?.tone ?? 'saff',
    }).select('id').single());
    id = Number(ins!.id);
  }
  try {
    const lines: any[] = [];
    const seen = new Set<number>();
    for (const l of d.lines.filter(x => x.name.trim())) {
      const ing = await ingredientId(db, l.name);
      if (seen.has(ing)) continue;
      seen.add(ing);
      const q = l.quantity.trim() ? num(l.quantity) : null;
      const label = l.name.trim().charAt(0).toUpperCase() + l.name.trim().slice(1);
      lines.push({ recipe_id: id, ingredient_id: ing, label, quantity: Number.isFinite(q as number) ? q : null, unit: l.unit.trim(), position: lines.length + 1 });
    }
    if (lines.length) ok(await db.from('recipe_ingredients').insert(lines));
    const steps = d.steps.filter(x => x.text.trim()).map((s, k) => {
      const t = s.timerMin.trim() ? Math.round(num(s.timerMin) * 60) : 0;
      return { recipe_id: id, position: k + 1, instruction: s.text.trim(), timer_sec: Number.isFinite(t) ? t : 0 };
    });
    if (steps.length) ok(await db.from('steps').insert(steps));
    if (d.isFamily) ok(await db.from('family_stories').insert({ recipe_id: id, cook_name: d.cookName.trim(), story: d.story.trim(), region: d.region.trim() || null }));
  } catch (e) {
    if (!editId) await db.from('recipes').delete().eq('id', id); // no half-saved recipe
    throw e;
  }
  return id;
}

export async function deleteRecipe(db: DB, me: string, id: number) {
  ok(await db.from('recipes').delete().eq('id', id).eq('owner_id', me));
}
export async function setVisibility(db: DB, me: string, id: number, v: Visibility) {
  ok(await db.from('recipes').update({ visibility: v }).eq('id', id).eq('owner_id', me));
}
/*
 * On/off relations are written as "set to this state" (never "flip"): repeating the call is
 * harmless, so fast double taps or retries can't leave the database in the opposite state.
 * Turning on = insert … on conflict do nothing; turning off = delete.
 */
export async function setFavorite(db: DB, me: string, id: number, on: boolean) {
  if (on) ok(await db.from('favorites').upsert({ user_id: me, recipe_id: id }, { onConflict: 'user_id,recipe_id', ignoreDuplicates: true }));
  else ok(await db.from('favorites').delete().eq('user_id', me).eq('recipe_id', id));
}
/** Following someone notifies them (database trigger, only on a real new follow). */
export async function setFollow(db: DB, me: string, other: string, on: boolean) {
  if (on) ok(await db.from('follows').upsert({ follower_id: me, followee_id: other }, { onConflict: 'follower_id,followee_id', ignoreDuplicates: true }));
  else ok(await db.from('follows').delete().eq('follower_id', me).eq('followee_id', other));
}

/* ------------------------------------------------------------------ ratings & comments (SD3, SD4) */
export async function ratingSummary(db: DB, recipeId: number) {
  const [r, rows] = await Promise.all([
    db.from('recipes').select('base_rating, base_count').eq('id', recipeId).maybeSingle().then(ok),
    db.from('ratings').select('stars').eq('recipe_id', recipeId).then(ok),
  ]);
  const baseAvg = Number((r as any)?.base_rating ?? 0), baseN = Number((r as any)?.base_count ?? 0);
  const hist = [0, 0, 0, 0, 0];
  if (baseN) { // spread the imported ratings around their average
    const w = [1, 2, 3, 4, 5].map(k => Math.exp(-((k - baseAvg) ** 2) / 0.6));
    const sw = w.reduce((a, b) => a + b, 0);
    w.forEach((x, i) => (hist[i] += Math.round((x / sw) * baseN)));
  }
  (rows ?? []).forEach((x: any) => (hist[x.stars - 1] += 1));
  const count = baseN + (rows ?? []).length;
  const sum = baseAvg * baseN + (rows ?? []).reduce((a: number, b: any) => a + b.stars, 0);
  return { avg: count ? Math.round((sum / count) * 10) / 10 : 0, count, hist };
}

/** SD4 — one rating per member: upsert on (user_id, recipe_id). The author is notified by a trigger. */
export async function rate(db: DB, me: string, recipeId: number, stars: number) {
  ok(await db.from('ratings').upsert({ user_id: me, recipe_id: recipeId, stars, created_at: new Date().toISOString() }, { onConflict: 'user_id,recipe_id' }));
}

export async function comments(db: DB, recipeId: number, me: string | null): Promise<Comment[]> {
  const [rows, rates] = await Promise.all([
    db.from('comments').select('*, profiles!comments_user_id_fkey(display_name, color), comment_likes(user_id)').eq('recipe_id', recipeId).order('created_at', { ascending: false }).then(ok),
    db.from('ratings').select('user_id, stars').eq('recipe_id', recipeId).then(ok),
  ]);
  const starsBy = new Map((rates ?? []).map((x: any) => [x.user_id, x.stars]));
  return (rows ?? []).map((c: any) => ({
    id: Number(c.id), userId: c.user_id, author: c.profiles?.display_name ?? 'Cook', color: c.profiles?.color ?? '#EE7A1E', content: c.content,
    photoUri: c.photo_url ?? undefined, photoDish: c.photo_dish ?? undefined, createdAt: c.created_at, stars: starsBy.get(c.user_id) ?? 0,
    likes: (c.comment_likes ?? []).length, liked: !!me && (c.comment_likes ?? []).some((l: any) => l.user_id === me),
  }));
}

/** SD3 — the comment is saved; a database trigger then notifies the recipe author. */
export async function addComment(db: DB, me: string, recipeId: number, content: string, photoUri?: string) {
  const photo = photoUri ? await uploadFile(db, me, photoUri, 'comments') : null;
  ok(await db.from('comments').insert({ user_id: me, recipe_id: recipeId, content: content.trim(), photo_url: photo }));
}
export async function deleteComment(db: DB, _me: string, id: number) {
  ok(await db.from('comments').delete().eq('id', id)); // RLS: author or admin only
}
export async function setLike(db: DB, me: string, commentId: number, on: boolean) {
  if (on) ok(await db.from('comment_likes').upsert({ user_id: me, comment_id: commentId }, { onConflict: 'user_id,comment_id', ignoreDuplicates: true }));
  else ok(await db.from('comment_likes').delete().eq('user_id', me).eq('comment_id', commentId));
}

/* ------------------------------------------------------------------ notifications */
/** Notifications to myself (cooking timers). Notifications to others are created by triggers. */
export async function notify(db: DB, userId: string, type: NotificationType, title: string, body?: string, link?: string) {
  ok(await db.from('notifications').insert({ user_id: userId, type, title, body: body ?? null, link: link ?? null }));
}
export async function notifications(db: DB, me: string): Promise<Notification[]> {
  const rows = ok(await db.from('notifications').select('*').eq('user_id', me).order('created_at', { ascending: false }).limit(60));
  return (rows ?? []).map((r: any) => ({ id: Number(r.id), type: r.type, title: r.title, body: r.body ?? undefined, link: r.link ?? undefined, read: !!r.read, createdAt: r.created_at }));
}
export async function unreadCount(db: DB, me: string) {
  const r = await db.from('notifications').select('id', { count: 'exact', head: true }).eq('user_id', me).eq('read', false);
  if (r.error) throw new Error(r.error.message);
  return r.count ?? 0;
}
export async function markRead(db: DB, me: string, id?: number) {
  let q = db.from('notifications').update({ read: true }).eq('user_id', me);
  if (id) q = q.eq('id', id);
  ok(await q);
}

/* ------------------------------------------------------------------ fridge (SD5) */
export async function fridge(db: DB, me: string): Promise<FridgeItem[]> {
  const rows = ok(await db.from('fridge_items').select('added_at, ingredients(id, key, name, color)').eq('user_id', me).order('added_at', { ascending: false }));
  return (rows ?? []).map((r: any) => ({ ingredientId: Number(r.ingredients.id), key: r.ingredients.key, name: r.ingredients.name, color: r.ingredients.color }));
}
export async function addToFridge(db: DB, me: string, name: string) {
  const id = await ingredientId(db, name);
  ok(await db.from('fridge_items').upsert({ user_id: me, ingredient_id: id }, { onConflict: 'user_id,ingredient_id', ignoreDuplicates: true }));
  return id;
}
export async function removeFromFridge(db: DB, me: string, ingredient: number) {
  ok(await db.from('fridge_items').delete().eq('user_id', me).eq('ingredient_id', ingredient));
}
export async function ingredientSuggestions(db: DB, prefix: string, me: string) {
  const p = clean(prefix).toLowerCase();
  if (!p) return [];
  const [rows, have] = await Promise.all([
    db.from('ingredients').select('id, name, color').or(`key.ilike.${p}*,name.ilike.${p}*`).order('name').limit(12).then(ok),
    fridgeIds(db, me),
  ]);
  return (rows ?? []).filter((r: any) => !have.has(Number(r.id))).slice(0, 6).map((r: any) => ({ id: Number(r.id), name: r.name as string, color: r.color as string }));
}

/** "What can I cook?" — match % = owned ingredients / required ingredients, best first. */
export async function fridgeMatches(db: DB, me: string): Promise<RecipeMatch[]> {
  const [cards, lines, have] = await Promise.all([
    listRecipes(db, me),
    db.from('recipe_ingredients').select('recipe_id, ingredient_id, label, position').order('position').then(ok),
    fridgeIds(db, me),
  ]);
  const by = new Map<number, { total: number; have: number; missing: string[] }>();
  for (const l of (lines ?? []) as any[]) {
    const rid = Number(l.recipe_id);
    const e = by.get(rid) ?? { total: 0, have: 0, missing: [] };
    e.total++;
    if (have.has(Number(l.ingredient_id))) e.have++; else e.missing.push(l.label);
    by.set(rid, e);
  }
  return cards
    .filter(c => by.has(c.id))
    .map(c => { const e = by.get(c.id)!; return { recipe: c, pct: e.have / e.total, missing: e.missing }; })
    .sort((a, b) => b.pct - a.pct || a.missing.length - b.missing.length);
}

/* ------------------------------------------------------------------ planner */
async function planRows(db: DB, me: string, mondayIso: string) {
  const end = isoDay(addDays(parseDay(mondayIso), 6));
  return (ok(await db.from('meal_plan_entries').select('*').eq('user_id', me).gte('day', mondayIso).lte('day', end)) ?? []) as any[];
}
export async function weekPlan(db: DB, me: string, mondayIso: string): Promise<PlanEntry[]> {
  const [rows, cards] = await Promise.all([planRows(db, me, mondayIso), listRecipes(db, me)]);
  const byId = new Map(cards.map(c => [c.id, c]));
  const order: Record<string, number> = { BREAKFAST: 0, LUNCH: 1, DINNER: 2, SNACK: 3 };
  return rows
    .filter(r => byId.has(Number(r.recipe_id)))
    .map(r => ({ id: Number(r.id), day: r.day, mealType: r.meal_type, servings: r.servings, recipe: byId.get(Number(r.recipe_id))! }))
    .sort((a, b) => a.day.localeCompare(b.day) || order[a.mealType] - order[b.mealType]);
}
export async function addToPlan(db: DB, me: string, recipeId: number, day: string, meal: MealType, servings = 2) {
  ok(await db.from('meal_plan_entries').insert({ user_id: me, recipe_id: recipeId, day, meal_type: meal, servings }));
}
export async function removeFromPlan(db: DB, me: string, id: number) {
  ok(await db.from('meal_plan_entries').delete().eq('id', id).eq('user_id', me));
}

/* ------------------------------------------------------------------ shopping list (SD6) */
/** Community souk price of the last 30 days when there is one (upgrade_v2.sql), else none. */
async function livePrices(db: DB, ids: number[]): Promise<Map<number, number>> {
  if (!ids.length) return new Map();
  const res = await db.from('ingredient_prices').select('ingredient_id, live_price').in('ingredient_id', ids);
  if (res.error) return new Map();
  return new Map(((res.data ?? []) as any[]).filter(r => r.live_price != null).map(r => [Number(r.ingredient_id), Math.round(Number(r.live_price) * 100) / 100]));
}

export async function shoppingList(db: DB, me: string): Promise<{ items: ShoppingItem[]; skipped: number }> {
  const rows = ok(await db.from('shopping_items').select('*').eq('user_id', me).order('aisle').order('name'));
  const skipped = Number((await getPref(`shopping_skipped_${me}`)) ?? 0);
  return {
    skipped,
    items: (rows ?? []).map((r: any) => ({ id: Number(r.id), name: r.name, quantity: r.quantity == null ? null : Number(r.quantity), unit: r.unit, aisle: r.aisle, price: Number(r.price), checked: !!r.checked, fromPlan: !!r.from_plan })),
  };
}

/** Sum the ingredients of the week's meals (scaled to servings), skip what is in the fridge, keep manual items. */
export async function rebuildShoppingList(db: DB, me: string, mondayIso: string) {
  const entries = await planRows(db, me, mondayIso);
  const recipeIds = [...new Set(entries.map(e => Number(e.recipe_id)))];
  const [recipes, lines, have, oldItems] = await Promise.all([
    recipeIds.length ? db.from('recipes').select('id, servings').in('id', recipeIds).then(ok) : Promise.resolve([]),
    recipeIds.length ? db.from('recipe_ingredients').select('recipe_id, quantity, unit, ingredients(id, name, aisle, price)').in('recipe_id', recipeIds).then(ok) : Promise.resolve([]),
    fridgeIds(db, me),
    db.from('shopping_items').select('name, checked').eq('user_id', me).eq('from_plan', true).then(ok),
  ]);
  const servingsOf = new Map(((recipes ?? []) as any[]).map(r => [Number(r.id), r.servings as number]));
  const checked = new Set(((oldItems ?? []) as any[]).filter(i => i.checked).map(i => i.name as string));
  const need = new Map<string, { id: number; name: string; aisle: string; price: number; unit: string; qty: number | null }>();
  for (const e of entries) {
    for (const l of ((lines ?? []) as any[]).filter(x => Number(x.recipe_id) === Number(e.recipe_id))) {
      const ing = l.ingredients;
      const k = `${ing.id}|${l.unit ?? ''}`;
      const add = l.quantity == null ? null : (Number(l.quantity) * e.servings) / (servingsOf.get(Number(e.recipe_id)) ?? 2);
      const cur = need.get(k);
      if (cur) cur.qty = cur.qty == null || add == null ? cur.qty ?? add : cur.qty + add;
      else need.set(k, { id: Number(ing.id), name: ing.name, aisle: ing.aisle, price: Number(ing.price), unit: l.unit ?? '', qty: add });
    }
  }
  const skippedIds = new Set<number>();
  const rows: any[] = [];
  const live = await livePrices(db, [...need.values()].map(n => n.id));
  for (const n of need.values()) {
    if (have.has(n.id)) { skippedIds.add(n.id); continue; }
    rows.push({ user_id: me, ingredient_id: n.id, name: n.name, quantity: n.qty == null ? null : Math.round(n.qty * 10) / 10, unit: n.unit, aisle: n.aisle, price: live.get(n.id) ?? n.price, checked: checked.has(n.name), from_plan: true });
  }
  ok(await db.from('shopping_items').delete().eq('user_id', me).eq('from_plan', true));
  if (rows.length) ok(await db.from('shopping_items').insert(rows));
  await setPref(`shopping_skipped_${me}`, String(skippedIds.size));
  return skippedIds.size;
}

/** Detail screen → "Add missing to shopping list". Returns how many items were added. */
export async function addMissingToList(db: DB, me: string, recipeId: number, servings: number) {
  const [r, lines, have, open] = await Promise.all([
    db.from('recipes').select('servings').eq('id', recipeId).single().then(ok),
    db.from('recipe_ingredients').select('quantity, unit, ingredients(id, name, aisle, price)').eq('recipe_id', recipeId).then(ok),
    fridgeIds(db, me),
    db.from('shopping_items').select('ingredient_id').eq('user_id', me).eq('checked', false).then(ok),
  ]);
  const onList = new Set(((open ?? []) as any[]).map(x => Number(x.ingredient_id)));
  const live = await livePrices(db, ((lines ?? []) as any[]).map(l => Number(l.ingredients.id)));
  const rows = ((lines ?? []) as any[])
    .filter(l => !have.has(Number(l.ingredients.id)) && !onList.has(Number(l.ingredients.id)))
    .map(l => ({
      user_id: me, ingredient_id: Number(l.ingredients.id), name: l.ingredients.name, aisle: l.ingredients.aisle, price: live.get(Number(l.ingredients.id)) ?? Number(l.ingredients.price), unit: l.unit,
      quantity: l.quantity == null ? null : Math.round(((Number(l.quantity) * servings) / ((r as any)?.servings ?? 2)) * 10) / 10,
    }));
  if (rows.length) ok(await db.from('shopping_items').insert(rows));
  return rows.length;
}
export async function addShoppingItem(db: DB, me: string, name: string) {
  const id = await ingredientId(db, name);
  const i = ok(await db.from('ingredients').select('name, aisle, price').eq('id', id).single());
  ok(await db.from('shopping_items').insert({ user_id: me, ingredient_id: id, name: i!.name, aisle: i!.aisle, price: i!.price }));
}
export async function setShoppingChecked(db: DB, me: string, id: number, checked: boolean) {
  ok(await db.from('shopping_items').update({ checked }).eq('id', id).eq('user_id', me));
}
export async function removeShoppingItem(db: DB, me: string, id: number) {
  ok(await db.from('shopping_items').delete().eq('id', id).eq('user_id', me));
}
/** Ticked items go to the fridge (you bought them) and leave the list. */
export async function checkoutShopping(db: DB, me: string) {
  const done = (ok(await db.from('shopping_items').select('ingredient_id').eq('user_id', me).eq('checked', true)) ?? []) as any[];
  const ids = [...new Set(done.map(d => Number(d.ingredient_id)).filter(Boolean))];
  if (ids.length) ok(await db.from('fridge_items').upsert(ids.map(i => ({ user_id: me, ingredient_id: i })), { onConflict: 'user_id,ingredient_id', ignoreDuplicates: true }));
  ok(await db.from('shopping_items').delete().eq('user_id', me).eq('checked', true));
  return done.length;
}

/* ------------------------------------------------------------------ home location */
/** The member's home location (profile), El Ghazela for guests — used when GPS is off. */
export async function home(db: DB) {
  const { data } = await db.auth.getUser();
  const p = data.user ? ok(await db.from('profiles').select('home_lat, home_lng, home_label').eq('id', data.user.id).maybeSingle()) : null;
  return { lat: Number(p?.home_lat ?? 36.8915), lng: Number(p?.home_lng ?? 10.1855), label: (p?.home_label as string) ?? 'El Ghazela' };
}
