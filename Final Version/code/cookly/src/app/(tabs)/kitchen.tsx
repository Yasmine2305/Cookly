// Smart kitchen — Fridge (match %), Planner + shopping list (SD5, SD6), Stores.
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, TextInput, View } from 'react-native';
import { Arch } from '@/components/Dish';
import { Icon } from '@/components/Icon';
import { openRecipe } from '@/components/RecipeViews';
import { NearbyStores } from '@/components/StoreMap';
import { Button, Card, Chip, Empty, H1, matchColor, Ring, Screen, SectionHead, Segmented, Sheet, T } from '@/components/ui';
import * as repo from '@/db/repo';
import * as smart from '@/db/smart';
import { useApp, useData, useDebounced } from '@/lib/app';
import { addDays, dayIndex, fmtDate, isoDay, mondayOf } from '@/lib/dates';
import { dayLong, dayShort, ingName, label } from '@/lib/i18n';
import { reportError, safely } from '@/lib/errors';
import { rollbackTo, syncState, tapFeedback } from '@/lib/sync';
import { fmtQty, MEAL_TYPES, type MealType, type RecipeCard, type RecipeMatch, type ShoppingItem } from '@/models';
import { F, shadow } from '@/theme';

type Tab = 'fridge' | 'planner' | 'stores';

export default function Kitchen() {
  const { user, t } = useApp();
  const params = useLocalSearchParams<{ tab?: string }>();
  const [tab, setTab] = useState<Tab>((params.tab as Tab) ?? 'fridge');
  const [lastParam, setLastParam] = useState(params.tab);
  if (params.tab !== lastParam) { setLastParam(params.tab); if (params.tab) setTab(params.tab as Tab); }

  if (!user) {
    return (
      <Screen>
        <H1 a={t('k.smart')} b={t('k.kitchen')} />
        <Empty icon="fridge" title={t('k.guestTitle')} text={t('k.guestText')} action={t('common.createAccount')} onAction={() => router.push('/sign-in?mode=signUp')} />
      </Screen>
    );
  }
  return (
    <Screen>
      <H1 a={t('k.smart')} b={t('k.kitchen')} />
      <Segmented options={[{ key: 'fridge', label: t('k.fridge') }, { key: 'planner', label: t('k.planner') }, { key: 'stores', label: t('k.stores') }]} value={tab} onChange={setTab} style={{ marginBottom: 18 }} />
      {tab === 'fridge' ? <Fridge /> : tab === 'planner' ? <Planner /> : <Stores />}
    </Screen>
  );
}

/* ------------------------------------------------------------------ fridge (with expiry dates + anti-waste) */
type FridgeChip = { ingredientId: number; key: string; name: string; color: string; expiresOn?: string; product?: string; price: number; packKg: number };

function Fridge() {
  const { c, db, user, refresh, toast, textScale, t } = useApp();
  const me = user!.id;
  const [text, setText] = useState('');
  const [open, setOpen] = useState<FridgeChip | null>(null);
  const { data, mutate, reload } = useData(async d => {
    // expiry dates need upgrade_v2.sql; without it the fridge still works, undated
    const dated = await smart.fridgeWithDates(d, me).then(x => x, () => null);
    const [items, matches] = await Promise.all([
      dated ? Promise.resolve(dated) : repo.fridge(d, me).then(x => x.map(i => ({ ...i, price: 0, packKg: 0 }) as FridgeChip)),
      repo.fridgeMatches(d, me),
    ]);
    const soon = items.filter(i => { const k = smart.daysLeft(i.expiresOn); return k !== undefined && k <= 3; });
    const ingr = soon.length ? await smart.recipeIngredientIds(d, matches.map(m => m.recipe.id)) : new Map<number, number[]>();
    const soonIds = new Set(soon.map(s => s.ingredientId));
    const rescue = matches.filter(m => (ingr.get(m.recipe.id) ?? []).some(x => soonIds.has(x))).slice(0, 4);
    return { items, matches, soon, rescue, dated: !!dated };
  }, [me]);
  const prefix = useDebounced(text.trim(), 250);
  const { data: sugg } = useData(d => (prefix ? repo.ingredientSuggestions(d, prefix, me) : Promise.resolve([])), [prefix, me]);

  async function add(name: string) {
    const n = name.trim();
    if (!n) return;
    setText(''); // cleared at once: a second Enter / tap can't add it twice
    try {
      if (data?.dated) await smart.addToFridgeDated(db, me, n); else await repo.addToFridge(db, me, n);
      refresh();
    } catch (e) { setText(n); throw e; }
  }
  /** Removed by mistake (not eaten, not thrown): instant, with Undo. */
  function setHave(id: number, name: string, on: boolean) {
    return syncState(`fridge:${me}:${id}`, on, v => (v ? repo.addToFridge(db, me, name) : repo.removeFromFridge(db, me, id)))
      .then(refresh, e => { reportError(e); reload(); });
  }
  function remove(i: FridgeChip) {
    mutate(d => ({ ...d, items: d.items.filter(x => x.ingredientId !== i.ingredientId) }));
    setHave(i.ingredientId, i.name, false);
    toast(t('k.removed', { x: ingName(i.name) }), { label: t('common.undo'), run: () => setHave(i.ingredientId, i.name, true) });
  }
  async function leave(i: FridgeChip, outcome: 'USED' | 'WASTED') {
    await smart.leaveFridge(db, me, i, outcome);
    setOpen(null);
    mutate(d => ({ ...d, items: d.items.filter(x => x.ingredientId !== i.ingredientId) }));
    refresh();
    toast(outcome === 'USED' ? t('k.saved', { v: i.price.toFixed(1), x: ingName(i.name) }) : t('k.loggedWasted', { x: ingName(i.name) }), { label: t('waste.title'), run: () => router.push('/waste') });
  }
  async function setDate(i: FridgeChip, days: number) {
    const iso = isoDay(addDays(new Date(), days));
    await smart.setExpiry(db, me, i.ingredientId, iso);
    mutate(d => ({ ...d, items: d.items.map(x => (x.ingredientId === i.ingredientId ? { ...x, expiresOn: iso } : x)) }));
    setOpen(o => (o ? { ...o, expiresOn: iso } : o));
    refresh();
  }
  const badge = (iso?: string) => {
    const k = smart.daysLeft(iso);
    if (k === undefined) return null;
    const col = k <= 2 ? c.harissa : k <= 5 ? c.saffronD : c.ink2;
    const label = k < 0 ? t('waste.expired') : k === 0 ? t('waste.today') : t('waste.inDays', { n: k });
    return <View style={{ backgroundColor: k <= 2 ? c.harissaL : c.sand, borderRadius: 8, paddingHorizontal: 6, paddingVertical: 1 }}><T v="extrabold" size={10} color={col}>{label}</T></View>;
  };

  return (
    <>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={[{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: c.card, borderRadius: 18, paddingHorizontal: 14, height: 52 }, shadow(c)]}>
          <Icon name="plus" size={18} color={c.ink2} />
          <TextInput value={text} onChangeText={setText} placeholder={t('k.addIngredient')} placeholderTextColor={c.ink2 + '99'} onSubmitEditing={() => safely(() => add(text))} returnKeyType="done"
            style={[{ flex: 1, fontFamily: F.semibold, fontSize: 15 * textScale, color: c.ink }, { outlineStyle: 'none' } as any]} />
        </View>
        {text.trim() ? (
          <Pressable onPress={() => safely(() => add(text))} accessibilityRole="button" accessibilityLabel={t('k.addToFridge')}
            style={({ pressed }) => ({ width: 52, height: 52, borderRadius: 18, backgroundColor: c.ink, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.8 : 1 })}>
            <Icon name="check" size={20} color={c.bg} />
          </Pressable>
        ) : (
          <Pressable onPress={() => router.push('/scan')} accessibilityRole="button" accessibilityLabel={t('scan.title')}
            style={({ pressed }) => ({ width: 52, height: 52, borderRadius: 18, backgroundColor: c.saffron, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.8 : 1 })}>
            <Icon name="barcode" size={20} color="#fff" />
          </Pressable>
        )}
      </View>
      {sugg?.length ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
          {sugg.map(s => <Chip key={s.id} label={ingName(s.name)} icon="plus" onPress={() => safely(() => add(s.name))} />)}
        </View>
      ) : null}

      {data?.soon.length ? (
        <Pressable onPress={() => router.push('/waste')} style={{ flexDirection: 'row', gap: 10, alignItems: 'center', backgroundColor: c.harissaL, borderRadius: 18, padding: 12, marginTop: 14 }}>
          <Icon name="alert" size={18} color={c.harissa} />
          <View style={{ flex: 1 }}>
            <T v="extrabold" size={13} color={c.harissa}>{t('waste.useSoon')}: {data.soon.map(s => ingName(s.name)).join(', ')}</T>
            <T size={12} color={c.harissa}>{t('home.expiringSub')}</T>
          </View>
          <Icon name="leaf" size={18} color={c.harissa} />
        </Pressable>
      ) : null}

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 16 }}>
        {data?.items.map(i => (
          <Pressable key={i.ingredientId} onPress={() => (data.dated ? setOpen(i) : undefined)} accessibilityLabel={i.name}
            style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: c.card, borderRadius: 14, paddingLeft: 8, paddingRight: 6, height: 38, opacity: pressed ? 0.85 : 1 }, shadow(c)]}>
            <View style={{ width: 20, height: 20, borderRadius: 6, backgroundColor: i.color }} />
            <T v="bold" size={13}>{ingName(i.name)}</T>
            {badge(i.expiresOn)}
            <Pressable onPress={() => (data.dated ? setOpen(i) : remove(i))} hitSlop={10} accessibilityLabel={t('k.remove', { x: i.name })}><Icon name="x" size={14} color={c.ink2} /></Pressable>
          </Pressable>
        ))}
      </View>
      {data && !data.items.length ? <Empty icon="fridge" title={t('k.emptyFridge')} text={t('k.emptyFridgeText')} /> : null}

      {data?.rescue.length ? (
        <>
          <SectionHead title={t('waste.rescue')} />
          {data.rescue.map(m => <MatchCard key={m.recipe.id} m={m} />)}
        </>
      ) : null}

      <SectionHead title={t('k.cookNow')} action={data ? (data.items.length === 1 ? t('common.item') : t('common.items', { n: data.items.length })) : undefined} />
      {data?.matches.slice(0, 8).map(m => <MatchCard key={m.recipe.id} m={m} />)}

      {open ? (
        <Sheet visible onClose={() => setOpen(null)} title={ingName(open.name)}>
          {open.product ? <T size={13} color={c.ink2} style={{ marginBottom: 8 }}>{open.product}</T> : null}
          <T v="label" style={{ marginBottom: 8 }}>{t('waste.setExpiry')} {open.expiresOn ? `· ${open.expiresOn}` : ''}</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 18 }}>
            {([['+1d', 1], ['+3d', 3], ['+1 wk', 7], ['+2 wk', 14], ['+1 mo', 30]] as const).map(([l, d]) => <Chip key={l} label={l} onPress={() => safely(() => setDate(open, d))} />)}
          </View>
          <T v="bold" size={14} style={{ marginBottom: 10 }}>{t('waste.question', { x: ingName(open.name) })}</T>
          <View style={{ gap: 10 }}>
            <Button title={t('waste.ate')} icon="check" kind="olive" onPress={() => leave(open, 'USED')} />
            <Button title={t('waste.threw')} icon="trash" kind="danger" onPress={() => leave(open, 'WASTED')} />
            <Button title={t('k.removeMistake')} kind="ghost" size="sm" onPress={() => { const i = open; setOpen(null); remove(i); }} />
          </View>
        </Sheet>
      ) : null}
    </>
  );
}

function MatchCard({ m }: { m: RecipeMatch }) {
  const { c, t } = useApp();
  const col = matchColor(c, m.pct);
  return (
    <Card onPress={() => openRecipe(m.recipe.id)} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 12, padding: 12 }}>
      <Ring pct={m.pct} color={col} track={c.sand}><T v="extrabold" size={13}>{Math.round(m.pct * 100)}%</T></Ring>
      <View style={{ flex: 1 }}>
        <T v="display" size={16} lines={1}>{m.recipe.title}</T>
        {m.missing.length ? (
          <T v="semibold" size={12} color={c.harissa} lines={1}>{t('k.missing', { x: m.missing.slice(0, 2).join(', ') + (m.missing.length > 2 ? ` +${m.missing.length - 2}` : '') })}</T>
        ) : <T v="bold" size={12} color={c.olive}>{t('k.haveAll')}</T>}
      </View>
      <Icon name="next" size={16} color={c.ink2} />
    </Card>
  );
}

/* ------------------------------------------------------------------ planner + shopping list */
function Planner() {
  const { c, db, user, refresh, toast, textScale, t } = useApp();
  const me = user!.id;
  const [week, setWeek] = useState(0);
  const [day, setDay] = useState(dayIndex(new Date()));
  const [picker, setPicker] = useState(false);
  const [extra, setExtra] = useState('');
  const monday = addDays(mondayOf(new Date()), week * 7);
  const mIso = isoDay(monday);
  const { data, mutate, reload } = useData(async d => {
    const [plan, shop] = await Promise.all([repo.weekPlan(d, me, mIso), repo.shoppingList(d, me)]);
    return { plan, shop };
  }, [me, mIso]);

  const dayIso = isoDay(addDays(monday, day));
  const meals = data?.plan.filter(p => p.day === dayIso) ?? [];
  const groups = new Map<string, ShoppingItem[]>();
  data?.shop.items.forEach(i => groups.set(i.aisle, [...(groups.get(i.aisle) ?? []), i]));
  const total = data?.shop.items.filter(i => !i.checked).reduce((a, b) => a + b.price, 0) ?? 0;
  const ticked = data?.shop.items.filter(i => i.checked).length ?? 0;

  async function rebuild() {
    const skipped = await repo.rebuildShoppingList(db, me, mIso); refresh();
    toast(t('k.rebuilt', { w: week === 0 ? t('common.thisWeek') : week === 1 ? t('common.nextWeek') : t('k.selectedWeek'), n: skipped }));
  }
  const patchItems = (fn: (items: ShoppingItem[]) => ShoppingItem[]) => mutate(d => ({ ...d, shop: { ...d.shop, items: fn(d.shop.items) } }));
  function tick(i: ShoppingItem) {
    const on = !i.checked;
    const show = (checked: boolean) => patchItems(items => items.map(x => (x.id === i.id ? { ...x, checked } : x)));
    tapFeedback();
    show(on);
    syncState(`shop:${me}:${i.id}`, on, v => repo.setShoppingChecked(db, me, i.id, v))
      .catch(e => { show(rollbackTo(e, !on)); reportError(e); });
  }
  function drop(i: ShoppingItem) {
    patchItems(items => items.filter(x => x.id !== i.id));
    repo.removeShoppingItem(db, me, i.id).catch(e => { reportError(e); reload(); });
    toast(t('k.itemRemoved', { x: ingName(i.name) }));
  }
  function removeMeal(id: number) {
    mutate(d => ({ ...d, plan: d.plan.filter(p => p.id !== id) }));
    repo.removeFromPlan(db, me, id)
      .then(() => toast(t('k.mealRemoved'), { label: t('k.rebuild'), run: rebuild }))
      .catch(e => { reportError(e); reload(); });
  }
  async function addExtra() {
    const n = extra.trim();
    if (!n) return;
    setExtra('');
    try { await repo.addShoppingItem(db, me, n); refresh(); } catch (e) { setExtra(n); throw e; }
  }

  return (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
        <Pressable onPress={() => setWeek(w => w - 1)} hitSlop={10} accessibilityLabel={t('k.prevWeek')}><Icon name="back" size={18} color={c.ink2} /></Pressable>
        <T v="extrabold" size={13} color={c.ink2}>{week === 0 ? t('common.thisWeek') : week === 1 ? t('common.nextWeek') : week === -1 ? t('common.lastWeek') : fmtDate(monday)}</T>
        <Pressable onPress={() => setWeek(w => w + 1)} hitSlop={10} accessibilityLabel={t('common.nextWeek')}><Icon name="next" size={18} color={c.ink2} /></Pressable>
      </View>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {[0, 1, 2, 3, 4, 5, 6].map(i => {
          const on = i === day;
          const d = dayShort(i);
          const has = data?.plan.some(p => p.day === isoDay(addDays(monday, i)));
          return (
            <Pressable key={i} onPress={() => setDay(i)} accessibilityLabel={dayLong(i)}
              style={[{ flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 18, backgroundColor: on ? c.ink : c.card }, !on && shadow(c)]}>
              <T v="bold" size={11} color={on ? c.bg : c.ink2}>{d}</T>
              <T v="extrabold" size={17} color={on ? c.bg : c.ink}>{addDays(monday, i).getDate()}</T>
              <View style={{ width: 5, height: 5, borderRadius: 3, marginTop: 3, backgroundColor: has ? c.saffron : 'transparent' }} />
            </Pressable>
          );
        })}
      </View>

      <SectionHead title={dayLong(day)} action={t('k.addMeal')} onAction={() => setPicker(true)} />
      {meals.length ? meals.map(m => (
        <Card key={m.id} onPress={() => openRecipe(m.recipe.id)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 10, padding: 10 }}>
          <Arch dish={m.recipe.dish} tone={m.recipe.tone} coverUri={m.recipe.coverUri} seed={m.recipe.id} radiusBottom={12} style={{ width: 54, height: 60 }} />
          <View style={{ flex: 1 }}>
            <T v="label" color={c.saffronD}>{label('meal', m.mealType)} · {t('common.persShort', { n: m.servings })}</T>
            <T v="display" size={16} lines={1}>{m.recipe.title}</T>
            <T v="semibold" size={12} color={c.ink2}>{t('common.min', { n: m.recipe.timeMin })} · {t('common.tnd', { n: (m.recipe.cost * m.servings).toFixed(1) })}</T>
          </View>
          <Pressable onPress={() => removeMeal(m.id)} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('k.removeMeal')}>
            <Icon name="x" size={18} color={c.ink2} />
          </Pressable>
        </Card>
      )) : (
        <Pressable onPress={() => setPicker(true)} style={{ borderWidth: 1.5, borderStyle: 'dashed', borderColor: c.line, borderRadius: 20, padding: 18, alignItems: 'center' }}>
          <T v="bold" size={13} color={c.ink2}>{t('k.nothingPlanned')}</T>
        </Pressable>
      )}

      <View style={[{ backgroundColor: c.card, borderRadius: 24, padding: 16, marginTop: 22 }, shadow(c)]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <T v="display" size={20}>{t('k.shoppingList')}</T>
          <T v="extrabold" size={14} color={c.saffronD}>≈ {t('common.tnd', { n: total.toFixed(1) })}</T>
        </View>
        {data?.shop.skipped ? (
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', backgroundColor: c.oliveL, borderRadius: 14, padding: 10, marginTop: 12 }}>
            <Icon name="fridge" size={15} color={c.olive} />
            <T v="bold" size={12} color={c.olive} style={{ flex: 1 }}>{t('k.skipped', { n: data.shop.skipped })}</T>
          </View>
        ) : null}
        {[...groups.entries()].map(([aisle, items]) => (
          <View key={aisle} style={{ marginTop: 14 }}>
            <T v="label" style={{ marginBottom: 4 }}>{label('aisle', aisle)}</T>
            {items.map(i => (
              <Pressable key={i.id} onPress={() => tick(i)} onLongPress={() => drop(i)} accessibilityLabel={i.name}
                accessibilityRole="checkbox" accessibilityState={{ checked: i.checked }}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 9 }}>
                <View style={{ width: 24, height: 24, borderRadius: 8, borderWidth: 2, borderColor: i.checked ? c.olive : c.line, backgroundColor: i.checked ? c.olive : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
                  {i.checked ? <Icon name="check" size={14} color="#fff" strokeWidth={3} /> : null}
                </View>
                <T v="semibold" size={14} color={i.checked ? c.ink2 : c.ink} style={[{ flex: 1 }, i.checked && { textDecorationLine: 'line-through' }]}>
                  {ingName(i.name)}{i.quantity != null ? <T size={12} color={c.ink2}>  {fmtQty(i.quantity, i.unit)}</T> : null}
                </T>
                <T v="bold" size={13} color={c.ink2}>{t('common.tnd', { n: i.price.toFixed(1) })}</T>
              </Pressable>
            ))}
          </View>
        ))}
        {data && !data.shop.items.length ? <T size={13} color={c.ink2} style={{ marginTop: 12 }}>{t('k.listEmpty')}</T> : null}

        <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
          <TextInput value={extra} onChangeText={setExtra} placeholder={t('k.addItem')} placeholderTextColor={c.ink2 + '99'}
            onSubmitEditing={() => safely(addExtra)} returnKeyType="done"
            style={[{ flex: 1, borderWidth: 1.5, borderColor: c.line, borderRadius: 14, paddingHorizontal: 12, height: 44, fontFamily: F.semibold, fontSize: 14 * textScale, color: c.ink }, { outlineStyle: 'none' } as any]} />
          <Button title={t('common.add')} size="sm" kind="dark" onPress={addExtra} disabled={!extra.trim()} />
        </View>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
          <Button title={t('k.rebuildFromPlan')} icon="refresh" kind="soft" size="sm" onPress={rebuild} />
          {ticked ? <Button title={t('k.bought', { n: ticked })} icon="fridge" kind="olive" size="sm" onPress={async () => { const k = await repo.checkoutShopping(db, me); refresh(); toast(t('k.movedToFridge', { n: k })); }} /> : null}
        </View>
        <T size={11} color={c.ink2} style={{ marginTop: 8 }}>{t('k.tickHint')}</T>
      </View>

      <Button title={t('k.whereToBuy')} icon="pin" style={{ marginTop: 16 }} onPress={() => router.push('/map')} />
      <AddMealSheet visible={picker} onClose={() => setPicker(false)} day={dayIso} label={dayLong(day)} mondayIso={mIso} />
    </>
  );
}

function AddMealSheet({ visible, onClose, day, label: dayName, mondayIso }: { visible: boolean; onClose: () => void; day: string; label: string; mondayIso: string }) {
  const { c, db, user, refresh, toast, t } = useApp();
  const [meal, setMeal] = useState<MealType>('DINNER');
  const [q, setQ] = useState('');
  const [adding, setAdding] = useState<number | null>(null);
  const query = useDebounced(q, 300);
  // only loads while the sheet is open
  const { data } = useData(d => (visible ? repo.listRecipes(d, user!.id, { q: query, sort: 'rating' }) : Promise.resolve(undefined)), [query, user?.id, visible]);
  async function addMeal(r: RecipeCard) {
    if (adding !== null) return; // one at a time: no double-planned meal
    setAdding(r.id);
    try {
      await repo.addToPlan(db, user!.id, r.id, day, meal, 2);
      await repo.rebuildShoppingList(db, user!.id, mondayIso);
      refresh(); onClose(); setQ('');
      toast(t('k.added', { x: r.title }));
    } catch (e) { reportError(e); } finally { setAdding(null); }
  }
  return (
    <Sheet visible={visible} onClose={onClose} title={t('k.addTo', { x: dayName })}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
        {MEAL_TYPES.map(m => <Chip key={m} label={label('meal', m)} active={meal === m} onPress={() => setMeal(m)} />)}
      </View>
      <TextInput value={q} onChangeText={setQ} placeholder={t('k.searchRecipe')} placeholderTextColor={c.ink2 + '99'}
        style={[{ borderWidth: 1.5, borderColor: c.line, borderRadius: 14, paddingHorizontal: 12, height: 46, fontFamily: F.semibold, color: c.ink, marginBottom: 10, backgroundColor: c.card }, { outlineStyle: 'none' } as any]} />
      {data?.slice(0, 12).map(r => (
        <Pressable key={r.id} onPress={() => addMeal(r)} disabled={adding !== null} accessibilityRole="button" accessibilityLabel={t('k.addTo', { x: r.title })}
          style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, opacity: pressed || (adding !== null && adding !== r.id) ? 0.6 : 1 })}>
          <Arch dish={r.dish} tone={r.tone} coverUri={r.coverUri} seed={r.id} radiusBottom={10} style={{ width: 44, height: 48 }} />
          <View style={{ flex: 1 }}>
            <T v="bold" size={14} lines={1}>{r.title}</T>
            <T size={12} color={c.ink2}>{t('common.min', { n: r.timeMin })} · {t('common.tnd', { n: r.cost.toFixed(1) })}</T>
          </View>
          {adding === r.id ? <ActivityIndicator color={c.saffronD} /> : <Icon name="plus" size={18} color={c.saffronD} />}
        </Pressable>
      ))}
      {data && !data.length ? <T size={13} color={c.ink2} style={{ paddingVertical: 12 }}>{t('k.noMatch', { q })}</T> : null}
    </Sheet>
  );
}

/* ------------------------------------------------------------------ stores */
function Stores() {
  return <NearbyStores mapHeight={280} limit={5} />;
}
