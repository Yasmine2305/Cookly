// Search & filters — removable filter chips, bottom-sheet filters (time, budget, category, sort).
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { Icon } from '@/components/Icon';
import { FavButton, RecipeRow } from '@/components/RecipeViews';
import { Button, Chip, Empty, ErrorState, IconBtn, Screen, Segmented, Sheet, T } from '@/components/ui';
import * as repo from '@/db/repo';
import { nutritionFor } from '@/db/smart';
import { label } from '@/lib/i18n';
import { fitsDiet, type Diet } from '@/lib/nutrition';
import { useApp, useData, useDebounced } from '@/lib/app';
import { F, shadow } from '@/theme';

type Sort = 'rating' | 'new' | 'time';
const TIMES = [15, 20, 30, 45, 60, 0];
const BUDGETS = [3, 6, 0];

export default function Search() {
  const { c, user, textScale, t } = useApp();
  const params = useLocalSearchParams<{ cat?: string; q?: string }>();
  const [q, setQ] = useState(params.q ?? '');
  const [maxTime, setMaxTime] = useState(0);
  const [maxCost, setMaxCost] = useState(0);
  const [cat, setCat] = useState<number | undefined>(params.cat ? Number(params.cat) : undefined);
  const [sort, setSort] = useState<Sort>('rating');
  const [sheet, setSheet] = useState(false);
  const [diet, setDiet] = useState<Diet>('any');

  const query = useDebounced(q.trim(), 300); // search once typing pauses, not on every key
  const { data, error, reload } = useData(async db => {
    const [cats, list] = await Promise.all([
      repo.categories(db),
      repo.listRecipes(db, user?.id ?? null, { q: query, maxTime: maxTime || undefined, maxCost: maxCost || undefined, categoryId: cat, sort }),
    ]);
    if (diet === 'any') return { cats, list };
    const nut = await nutritionFor(db, list.map(r => r.id)).catch(() => null);
    return { cats, list: nut ? list.filter(r => fitsDiet(nut.get(r.id), diet)) : list };
  }, [query, maxTime, maxCost, cat, sort, user?.id, diet]);

  const catName = data?.cats.find(x => x.id === cat)?.name;
  const reset = () => { setMaxTime(0); setMaxCost(0); setCat(undefined); setSort('rating'); setDiet('any'); };
  const dietLabel = (d: Diet) => t(d === 'any' ? 'diet.any' : d === 'vegetarian' ? 'diet.vegetarian' : d === 'glutenFree' ? 'diet.glutenFree' : 'diet.dairyFree');

  return (
    <Screen bottomSpace={40}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <IconBtn name="back" label={t('common.back')} onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
      <View style={[{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: c.card, borderRadius: 18, paddingLeft: 16, paddingRight: 6, height: 54 }, shadow(c)]}>
        <Icon name="search" size={18} color={c.ink2} />
        <TextInput
          value={q} onChangeText={setQ} placeholder={t('search.ph')} placeholderTextColor={c.ink2 + '99'} autoFocus={!params.cat} returnKeyType="search"
          style={[{ flex: 1, fontFamily: F.semibold, fontSize: 15 * textScale, color: c.ink }, { outlineStyle: 'none' } as any]}
        />
        {q ? (
          <Pressable onPress={() => setQ('')} accessibilityRole="button" accessibilityLabel={t('search.clear')} hitSlop={8} style={{ padding: 4 }}>
            <Icon name="x" size={16} color={c.ink2} />
          </Pressable>
        ) : null}
        <Pressable onPress={() => setSheet(true)} accessibilityRole="button" accessibilityLabel={t('search.filters')} style={{ width: 42, height: 42, borderRadius: 14, backgroundColor: c.ink, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="filter" size={18} color={c.bg} />
        </Pressable>
      </View>
      </View>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 16 }}>
        {maxTime ? <Chip label={`≤ ${t('common.min', { n: maxTime })}`} active onRemove={() => setMaxTime(0)} /> : null}
        {maxCost ? <Chip label={`< ${t('common.tnd', { n: maxCost })}`} active onRemove={() => setMaxCost(0)} /> : null}
        {catName ? <Chip label={label('cat', catName)} active onRemove={() => setCat(undefined)} /> : null}
        {diet !== 'any' ? <Chip label={dietLabel(diet)} icon="leaf" active onRemove={() => setDiet('any')} /> : null}
        <Chip label={t('search.filter')} icon="plus" onPress={() => setSheet(true)} />
      </View>

      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 20, marginBottom: 12 }}>
        <T v="extrabold" size={14}>{data ? (data.list.length === 1 ? t('cb.count1') : t('cb.count', { n: data.list.length })) : ' '}</T>
        <T size={13} color={c.ink2}>{t('search.sortedBy')}<T v="extrabold" size={13}>{t(({ rating: 'search.top', new: 'search.newest', time: 'search.fastest' } as const)[sort])}</T></T>
      </View>

      {error && !data ? <ErrorState message={error} onRetry={reload} /> : null}
      {data && !data.list.length ? (
        <Empty icon="search" title={t('search.none')} text={t('search.noneText')} action={t('search.reset')} onAction={() => { reset(); setQ(''); }} />
      ) : null}
      {data?.list.map(r => <RecipeRow key={r.id} r={r} end={<FavButton r={r} size={36} />} />)}

      <Sheet visible={sheet} onClose={() => setSheet(false)} title={t('search.filters')} action={<Pressable onPress={reset}><T v="extrabold" size={13} color={c.saffronD}>{t('common.reset')}</T></Pressable>}>
        <T v="label" style={{ marginBottom: 8 }}>{t('search.maxTime')}</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 18 }}>
          {TIMES.map(m => <Chip key={m} label={m ? t('common.min', { n: m }) : t('common.any')} active={maxTime === m} onPress={() => setMaxTime(m)} />)}
        </View>
        <T v="label" style={{ marginBottom: 8 }}>{t('search.budget')}</T>
        <Segmented options={BUDGETS.map(b => ({ key: String(b), label: b ? `< ${t('common.tnd', { n: b })}` : t('common.any') }))} value={String(maxCost)} onChange={v => setMaxCost(Number(v))} style={{ marginBottom: 18 }} />
        <T v="label" style={{ marginBottom: 8 }}>{t('c.category')}</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 18 }}>
          <Chip label={t('common.all')} active={!cat} onPress={() => setCat(undefined)} />
          {data?.cats.map(x => <Chip key={x.id} label={label('cat', x.name)} active={cat === x.id} onPress={() => setCat(x.id)} />)}
        </View>
        <T v="label" style={{ marginBottom: 8 }}>{t('budget.diet')}</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 18 }}>
          {(['any', 'vegetarian', 'glutenFree', 'dairyFree'] as Diet[]).map(d => <Chip key={d} label={dietLabel(d)} active={diet === d} onPress={() => setDiet(d)} />)}
        </View>
        <T v="label" style={{ marginBottom: 8 }}>{t('search.sort')}</T>
        <Segmented options={[{ key: 'rating', label: t('search.top') }, { key: 'new', label: t('search.newest') }, { key: 'time', label: t('search.fastest') }]} value={sort} onChange={setSort} style={{ marginBottom: 20 }} />
        <Button title={data ? t('search.show', { n: data.list.length }) : t('search.showResults')} onPress={() => setSheet(false)} />
      </Sheet>
    </Screen>
  );
}
