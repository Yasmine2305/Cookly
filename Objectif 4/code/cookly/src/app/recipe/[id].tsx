// Recipe detail — hero, story, stats, ingredients (fridge check + servings), steps, plan, cook.
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, Share, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Arch } from '@/components/Dish';
import { Icon, type IconName } from '@/components/Icon';
import { Avatar, Button, Card, Chip, Empty, ErrorState, IconBtn, Loading, MenuRow, requireMember, Screen, Segmented, Sheet, Stars, T, Tag, VisTag } from '@/components/ui';
import * as repo from '@/db/repo';
import { nutritionFor } from '@/db/smart';
import type { Nutrition } from '@/lib/nutrition';
import { useApp, useData } from '@/lib/app';
import { confirm } from '@/lib/confirm';
import { addDays, dayIndex, isoDay, mondayOf } from '@/lib/dates';
import { dayShort, label } from '@/lib/i18n';
import { reportError } from '@/lib/errors';
import { rollbackTo, syncState, tapFeedback } from '@/lib/sync';
import { fmtQty, MEAL_TYPES, scaleQty, type MealType } from '@/models';
import { shadow } from '@/theme';

export default function RecipeDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const rid = Number(id);
  const { c, db, user, refresh, toast, t } = useApp();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<'ing' | 'steps'>('ing');
  const [servings, setServings] = useState<number | null>(null);
  const [planOpen, setPlanOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const { data, loading, error, reload, mutate } = useData(async d => {
    const [r, reviews, nut] = await Promise.all([
      repo.getRecipe(d, rid, user?.id ?? null), repo.ratingSummary(d, rid),
      nutritionFor(d, [rid]).then(m => m.get(rid), () => undefined), // needs upgrade_v2.sql
    ]);
    return { r, reviews, nut };
  }, [rid, user?.id]);

  if (loading) return <Loading />;
  if (error && !data) {
    return (
      <Screen>
        <IconBtn name="back" label={t('common.back')} onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
        <View style={{ height: 30 }} />
        <ErrorState message={error} onRetry={reload} />
      </Screen>
    );
  }
  const r = data?.r;
  if (!r) {
    return (
      <Screen>
        <IconBtn name="back" label={t('common.back')} onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
        <View style={{ height: 30 }} />
        <Empty icon="lock" title={t('common.notAvailable')} text={t('common.notAvailableText')} action={t('common.backHome')} onAction={() => router.replace('/')} />
      </Screen>
    );
  }

  const n = servings ?? r.servings;
  const mine = user?.id === r.ownerId;
  const missing = r.ingredients.filter(i => !i.inFridge);

  // Favourite and follow switch instantly; the server catches up (last tap wins), errors roll back.
  function favourite() {
    if (!requireMember(user, toast, t('need.fav'))) return;
    const on = !r!.isFav;
    const show = (isFav: boolean) => mutate(d => (d.r ? { ...d, r: { ...d.r, isFav } } : d));
    tapFeedback();
    show(on);
    toast(on ? t('r.favOn') : t('r.favOff'));
    syncState(`fav:${user!.id}:${r!.id}`, on, v => repo.setFavorite(db, user!.id, r!.id, v))
      .catch(e => { show(rollbackTo(e, !on)); reportError(e); });
  }
  function follow() {
    if (!requireMember(user, toast, t('need.follow'))) return;
    const on = !r!.isFollowing;
    const show = (isFollowing: boolean) => mutate(d => (d.r ? { ...d, r: { ...d.r, isFollowing } } : d));
    tapFeedback();
    show(on);
    toast(on ? t('r.followOn', { x: r!.ownerName }) : t('r.followOff', { x: r!.ownerName }));
    syncState(`follow:${user!.id}:${r!.ownerId}`, on, v => repo.setFollow(db, user!.id, r!.ownerId, v))
      .catch(e => { show(rollbackTo(e, !on)); reportError(e); });
  }
  async function addMissing() {
    if (!requireMember(user, toast, t('need.list'))) return;
    const k = await repo.addMissingToList(db, user!.id, r!.id, n);
    refresh();
    toast(k ? t('r.addedToList', { n: k }) : t('r.alreadyListed'), k ? { label: t('common.view'), run: () => router.push('/kitchen?tab=planner') } : undefined);
  }
  async function togglePublish() {
    const v = r!.visibility === 'PUBLIC' ? 'PRIVATE' : 'PUBLIC';
    await repo.setVisibility(db, user!.id, r!.id, v);
    refresh(); setMenu(false);
    toast(v === 'PUBLIC' ? t('r.published') : t('r.nowPrivate'));
  }
  function remove() {
    setMenu(false);
    confirm(t('r.confirmDelete'), t('r.confirmDeleteText', { x: r!.title }), t('common.delete'), async () => {
      await repo.deleteRecipe(db, user!.id, r!.id);
      refresh(); toast(t('r.deleted')); router.back();
    });
  }

  const stats: [IconName, string, string][] = [
    ['clock', t('common.min', { n: r.timeMin }), t('r.time')],
    ['tag', t('common.tnd', { n: r.cost.toFixed(1) }), t('r.perServing')],
    ['star', r.ratingCount ? r.rating.toFixed(1) : '–', r.ratingCount === 1 ? t('r.rating1') : t('r.ratings', { n: r.ratingCount })],
    ['flame', label('diff', r.difficulty), t('r.level')],
  ];

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Screen padded={false} bottomSpace={110}>
        <View style={{ height: 330, marginTop: -insets.top - 10 }}>
          <Arch dish={r.dish} tone={r.tone} coverUri={r.coverUri} seed={r.id} dishScale={0.8} radiusBottom={0}
            style={{ position: 'absolute', left: 30, right: 30, top: insets.top + 56, bottom: 0 }} />
          <View style={{ position: 'absolute', top: insets.top + 6, left: 20, right: 20, flexDirection: 'row', gap: 10 }}>
            <IconBtn name="back" label={t('common.back')} onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
            <View style={{ flex: 1 }} />
            <IconBtn name="share" label={t('r.share')} onPress={() => Share.share({ message: `${t('r.shareText', { x: r.title })}\n${r.description ?? ''}` }).catch(() => { /* share sheet closed */ })} />
            <IconBtn name="heart" label={r.isFav ? t('r.unsave') : t('r.save')} active={r.isFav} onPress={favourite} />
            {mine ? <IconBtn name="dots" label={t('r.more')} onPress={() => setMenu(true)} /> : null}
          </View>
        </View>

        <View style={{ paddingHorizontal: 20, paddingTop: 18 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
            {r.isFamily ? <Tag label={t('r.familyRecipe')} tone="sky" icon="heart" /> : null}
            {r.category ? <Tag label={label('cat', r.category)} tone="saff" /> : null}
            <VisTag visibility={r.visibility} />
          </View>
          <T v="display" size={30}>{r.title}</T>

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14 }}>
            <Avatar name={r.ownerName} color={r.ownerColor} size={40} />
            <View style={{ flex: 1 }}>
              <T v="extrabold" size={13}>{t('r.by', { x: mine ? t('common.you.lower') : r.ownerName })}</T>
              <T size={12} color={c.ink2} lines={1}>{[r.family ? t('r.recipeOf', { x: r.family.cookName }) : null, r.origin ?? r.ownerCity].filter(Boolean).join(' · ')}</T>
            </View>
            {!mine ? <Button title={r.isFollowing ? t('r.following') : t('r.follow')} kind={r.isFollowing ? 'soft' : 'dark'} size="sm" onPress={follow} /> : null}
          </View>

          <View style={{ flexDirection: 'row', gap: 8, marginTop: 16 }}>
            {stats.map(([icon, big, small]) => (
              <View key={small} style={[{ flex: 1, backgroundColor: c.card, borderRadius: 18, paddingVertical: 12, alignItems: 'center', gap: 2 }, shadow(c)]}>
                <Icon name={icon} size={18} color={c.saffronD} />
                <T v="extrabold" size={15}>{big}</T>
                <T size={10} color={c.ink2}>{small}</T>
              </View>
            ))}
          </View>

          {r.family ? (
            <View style={{ backgroundColor: c.skyL, borderRadius: 22, padding: 18, marginTop: 16 }}>
              <T v="quote" size={16}>{r.family.story}</T>
              <T v="semibold" size={12} color={c.ink2} style={{ marginTop: 8 }}>— {r.family.cookName}{r.family.region ? `, ${r.family.region}` : ''} · {t('r.savedBy', { x: mine ? t('common.you.lower') : r.ownerName })}</T>
            </View>
          ) : r.description ? (
            <T size={15} color={c.ink2} style={{ marginTop: 16 }}>{r.description}</T>
          ) : null}

          {data?.nut ? <NutritionCard n={data.nut} /> : null}

          <Segmented options={[{ key: 'ing', label: t('r.ingredients', { n: r.ingredients.length }) }, { key: 'steps', label: t('r.steps', { n: r.steps.length }) }]} value={tab} onChange={setTab} style={{ marginTop: 20 }} />

          {tab === 'ing' ? (
            <Card style={{ marginTop: 14 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                <T v="extrabold" size={14}>{t('r.for', { x: n > 1 ? t('common.people', { n }) : t('common.person') })}</T>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Stepper icon="minus" label={t('r.fewer')} onPress={() => setServings(Math.max(1, n - 1))} />
                  <T v="extrabold" size={15} style={{ minWidth: 24, textAlign: 'center' }}>{n}</T>
                  <Stepper icon="plus" label={t('r.moreServings')} onPress={() => setServings(Math.min(20, n + 1))} />
                </View>
              </View>
              {r.ingredients.map(i => (
                <View key={i.ingredientId} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderTopWidth: 1, borderTopColor: c.line }}>
                  <View style={{ width: 24, height: 24, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: user ? (i.inFridge ? c.oliveL : c.harissaL) : c.sand }}>
                    <Icon name={user ? (i.inFridge ? 'check' : 'plus') : 'check'} size={14} color={user ? (i.inFridge ? c.olive : c.harissa) : c.ink2} strokeWidth={2.6} />
                  </View>
                  <T v="semibold" size={14} style={{ flex: 1 }}>
                    {i.label}{user && !i.inFridge ? <T v="semibold" size={12} color={c.harissa}>{t('r.missing')}</T> : null}
                  </T>
                  <T v="extrabold" size={14} color={c.saffronD}>{fmtQty(scaleQty(i.quantity, r.servings, n), i.unit)}</T>
                </View>
              ))}
              {user && missing.length ? (
                <Button title={t('r.addMissing', { n: missing.length })} icon="cart" kind="soft" size="sm" onPress={addMissing} style={{ marginTop: 10 }} />
              ) : user ? (
                <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', marginTop: 10 }}>
                  <Icon name="check" size={16} color={c.olive} />
                  <T v="bold" size={13} color={c.olive}>{t('r.haveAll')}</T>
                </View>
              ) : null}
            </Card>
          ) : (
            <View style={{ marginTop: 14 }}>
              {r.steps.map(s => (
                <View key={s.position} style={{ flexDirection: 'row', gap: 14, marginBottom: 16 }}>
                  <View style={{ width: 32, height: 32, borderRadius: 12, backgroundColor: c.saffron, alignItems: 'center', justifyContent: 'center' }}>
                    <T v="extrabold" size={14} color="#fff">{s.position}</T>
                  </View>
                  <View style={{ flex: 1 }}>
                    <T size={15}>{s.instruction}</T>
                    {s.timerSec ? (
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 4 }}>
                        <Icon name="timer" size={13} color={c.saffronD} />
                        <T v="bold" size={12} color={c.saffronD}>{t('r.timer', { n: Math.round(s.timerSec / 60) })}</T>
                      </View>
                    ) : null}
                  </View>
                </View>
              ))}
            </View>
          )}

          <Card style={{ marginTop: 16 }} onPress={() => router.push({ pathname: '/reviews/[id]', params: { id: String(r.id) } })}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
              <T v="display" size={34}>{data?.reviews.avg ? data.reviews.avg.toFixed(1) : '–'}</T>
              <View style={{ flex: 1 }}>
                <Stars value={data?.reviews.avg ?? 0} size={15} />
                <T size={12} color={c.ink2} style={{ marginTop: 3 }}>{t('r.reviewsSub', { n: data?.reviews.count ?? 0, x: r.myRating ? t('r.youGave', { n: r.myRating }) : t('r.rateIt') })}</T>
              </View>
              <T v="extrabold" size={13} color={c.saffronD}>{t('r.reviews')}</T>
              <Icon name="next" size={16} color={c.saffronD} />
            </View>
          </Card>
        </View>
      </Screen>

      <View style={[{ position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 20, paddingTop: 12, paddingBottom: insets.bottom + 14, backgroundColor: c.bg, flexDirection: 'row', gap: 10, borderTopWidth: 1, borderTopColor: c.line }]}>
        <IconBtn name="cal" label={t('r.addWeek')} onPress={() => { if (requireMember(user, toast, t('need.plan'))) setPlanOpen(true); }} size={52} />
        <Button title={t('r.startCooking')} icon="flame" style={{ flex: 1 }} onPress={() => router.push({ pathname: '/cook/[id]', params: { id: String(r.id), servings: String(n) } })} />
      </View>

      <PlanSheet visible={planOpen} onClose={() => setPlanOpen(false)} recipeId={r.id} servings={n} title={r.title} />

      <Sheet visible={menu} onClose={() => setMenu(false)} title={t('r.yourRecipe')}>
        <MenuRow icon="edit" label={t('r.edit')} onPress={() => { setMenu(false); router.push({ pathname: '/create', params: { edit: String(r.id) } }); }} />
        <MenuRow icon={r.visibility === 'PUBLIC' ? 'lock' : 'globe'} label={r.visibility === 'PUBLIC' ? t('r.makePrivate') : t('r.publish')} onPress={togglePublish} />
        <MenuRow icon="trash" label={t('r.delete')} danger onPress={remove} />
      </Sheet>
    </View>
  );
}

function Stepper({ icon, onPress, label }: { icon: IconName; onPress: () => void; label: string }) {
  const { c } = useApp();
  return (
    <Pressable onPress={onPress} accessibilityLabel={label} hitSlop={6} style={{ width: 34, height: 34, borderRadius: 12, backgroundColor: c.sand, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={icon} size={16} color={c.ink} />
    </Pressable>
  );
}

/** Pick a day of this week (or next) and a meal to plan the recipe. */
function PlanSheet({ visible, onClose, recipeId, servings, title }: { visible: boolean; onClose: () => void; recipeId: number; servings: number; title: string }) {
  const { c, db, user, refresh, toast, t } = useApp();
  const [week, setWeek] = useState(0);
  const [day, setDay] = useState(dayIndex(new Date()));
  const [meal, setMeal] = useState<MealType>(new Date().getHours() < 15 ? 'LUNCH' : 'DINNER');
  const monday = addDays(mondayOf(new Date()), week * 7);
  async function save() {
    const d = isoDay(addDays(monday, day));
    await repo.addToPlan(db, user!.id, recipeId, d, meal, servings);
    await repo.rebuildShoppingList(db, user!.id, isoDay(monday)); // the list of the week the meal was added to
    refresh(); onClose();
    toast(t('r.planned', { x: title, d: dayShort(day), m: label('meal', meal) }), { label: t('common.view'), run: () => router.push('/kitchen?tab=planner') });
  }
  return (
    <Sheet visible={visible} onClose={onClose} title={t('r.addWeek')}>
      <Segmented options={[{ key: '0', label: t('common.thisWeek') }, { key: '1', label: t('common.nextWeek') }]} value={String(week)} onChange={v => setWeek(Number(v))} style={{ marginBottom: 14 }} />
      <View style={{ flexDirection: 'row', gap: 6, marginBottom: 16 }}>
        {[0, 1, 2, 3, 4, 5, 6].map(i => {
          const on = i === day;
          const d = dayShort(i);
          return (
            <Pressable key={i} onPress={() => setDay(i)} style={{ flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 16, backgroundColor: on ? c.ink : c.card }}>
              <T v="bold" size={11} color={on ? c.bg : c.ink2}>{d}</T>
              <T v="extrabold" size={16} color={on ? c.bg : c.ink}>{addDays(monday, i).getDate()}</T>
            </Pressable>
          );
        })}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 20 }}>
        {MEAL_TYPES.map(m => <Chip key={m} label={label('meal', m)} active={meal === m} onPress={() => setMeal(m)} />)}
      </View>
      <Button title={t('r.planFor', { x: servings > 1 ? t('common.people', { n: servings }) : t('common.person') })} icon="cal" onPress={save} />
    </Sheet>
  );
}

/** Calories & macros per serving, diet badges and allergens (estimated from the ingredients). */
function NutritionCard({ n }: { n: Nutrition }) {
  const { c, t } = useApp();
  const cells: [string, string][] = [[String(n.kcal), t('nut.kcal')], [`${n.protein} g`, t('nut.protein')], [`${n.carbs} g`, t('nut.carbs')], [`${n.fat} g`, t('nut.fat')]];
  const badges = [n.vegetarian && t('diet.vegetarian'), n.glutenFree && t('diet.glutenFree'), n.dairyFree && t('diet.dairyFree')].filter(Boolean) as string[];
  return (
    <Card style={{ marginTop: 14 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <T v="extrabold" size={14}>{t('nut.title')}</T>
        <T size={11} color={c.ink2}>{t('common.approx')}</T>
      </View>
      <View style={{ flexDirection: 'row', marginTop: 10 }}>
        {cells.map(([v, l], k) => (
          <View key={l} style={{ flex: 1, alignItems: 'center', borderLeftWidth: k ? 1 : 0, borderLeftColor: c.line }}>
            <T v="display" size={18}>{v}</T>
            <T size={11} color={c.ink2}>{l}</T>
          </View>
        ))}
      </View>
      {badges.length || n.allergens.length ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 12 }}>
          {badges.map(b => <Tag key={b} label={b} tone="olive" icon="leaf" />)}
          {n.allergens.length ? <Tag label={`${t('diet.contains')}: ${n.allergens.map(a => t(`allergen.${a}` as 'allergen.gluten')).join(', ')}`} tone="harissa" icon="alert" /> : null}
        </View>
      ) : null}
    </Card>
  );
}
