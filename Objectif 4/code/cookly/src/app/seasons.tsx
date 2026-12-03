// In season — what Tunisian markets sell at its best each month, and the community recipes
// that cook with it. Tap a product to see only its recipes.
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { RecipeRow } from '@/components/RecipeViews';
import { Chip, Screen, SectionHead, T, TopBar } from '@/components/ui';
import { pick, SEASONS } from '@/data/tunisia';
import * as repo from '@/db/repo';
import { recipesByIngredient } from '@/db/smart';
import { useApp, useData } from '@/lib/app';
import { MONTHS } from '@/lib/i18n';
import { shadow } from '@/theme';

const EMOJI: Record<string, string> = {
  Oranges: '🍊', 'Maltaise oranges': '🍊', Clementines: '🍊', Artichokes: '🌿', Fennel: '🌿', Carrots: '🥕', Cauliflower: '🥦', Spinach: '🥬',
  'Broad beans': '🫛', Peas: '🫛', Strawberries: '🍓', Loquats: '🟠', Zucchini: '🥒', 'New potatoes': '🥔', Apricots: '🍑', Peaches: '🍑',
  Tomatoes: '🍅', Peppers: '🫑', Watermelon: '🍉', Melon: '🍈', Figs: '🟣', Grapes: '🍇', Eggplant: '🍆', 'Prickly pears': '🌵',
  Pomegranates: '🔴', Okra: '🌱', 'Deglet Nour dates': '🌴', 'Olives & new oil': '🫒', Quince: '🍐', Pumpkin: '🎃', Turnips: '🥔',
};
/** Seasonal product (English name in data/tunisia.ts) → ingredient keys in the database. */
const KEYS: Record<string, string[]> = {
  Oranges: ['orange'], 'Maltaise oranges': ['orange'], Clementines: ['mandarin'], Artichokes: ['artichoke'], Fennel: ['fennel'],
  Carrots: ['carrot'], Cauliflower: ['cauliflower'], Spinach: ['spinach'], 'Broad beans': ['broad beans'], Peas: ['peas'],
  Strawberries: ['strawberries'], Zucchini: ['zucchini'], 'New potatoes': ['potato'], Apricots: ['apricot'], Peaches: ['peach'],
  Tomatoes: ['tomato'], Peppers: ['pepper'], Watermelon: ['watermelon'], Melon: ['melon'], Figs: ['figs'], Grapes: ['grape'],
  Eggplant: ['eggplant'], Pomegranates: ['pomegranate'], Okra: ['okra'], 'Deglet Nour dates': ['deglet nour', 'dates'],
  'Olives & new oil': ['olives'], Quince: ['quince'], Pumpkin: ['pumpkin'], Turnips: ['turnip'],
};
const ALL_KEYS = [...new Set(Object.values(KEYS).flat())];

export default function Seasons() {
  const { c, t, lang, user } = useApp();
  const [m, setM] = useState(new Date().getMonth());
  const [sel, setSel] = useState<string | null>(null); // selected product (English name)
  const { data } = useData(async d => {
    const [uses, cards] = await Promise.all([recipesByIngredient(d, ALL_KEYS), repo.listRecipes(d, user?.id ?? null, { publicOnly: true, sort: 'rating' })]);
    return { uses, cards };
  }, [user?.id]);

  const produce = SEASONS[m]!;
  const idsFor = (name: string) => new Set((KEYS[name] ?? []).flatMap(k => [...(data?.uses.get(k) ?? [])]));

  // recipes of the month: most seasonal products first, then best rated
  const list = useMemo(() => {
    if (!data) return [];
    const chosen = sel ? [sel] : produce.map(p => p[0]);
    const per = new Map(chosen.map(name => [name, idsFor(name)]));
    return data.cards
      .map(r => ({ r, uses: chosen.filter(name => per.get(name)!.has(r.id)) }))
      .filter(x => x.uses.length)
      .sort((a, b) => b.uses.length - a.uses.length || b.r.rating - a.r.rating)
      .slice(0, sel ? 20 : 10);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- produce/idsFor derive from m and data
  }, [data, m, sel]);

  const nameOf = (en: string) => pick(produce.find(p => p[0] === en)!, lang);
  return (
    <Screen bottomSpace={40}>
      <TopBar title={t('tool.seasons')} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 6 }}>
        {MONTHS[lang].map((name, k) => <Chip key={name} label={name} active={k === m} onPress={() => { setM(k); setSel(null); }} />)}
      </ScrollView>
      <T v="display" size={24} style={{ marginTop: 18 }}>{t('season.title', { m: MONTHS[lang][m]! })}</T>
      <T size={12} color={c.ink2} style={{ marginBottom: 12 }}>{t('season.tapHint')}</T>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {produce.map(p => {
          const n = data ? idsFor(p[0]).size : 0;
          const on = sel === p[0];
          return (
            <Pressable key={p[0]} onPress={() => setSel(on ? null : p[0])} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={pick(p, lang)}
              style={({ pressed }) => [{ width: '47.5%', backgroundColor: on ? c.saffL : c.card, borderRadius: 20, padding: 14, gap: 4, borderWidth: 2, borderColor: on ? c.saffron : 'transparent', opacity: pressed ? 0.85 : 1 }, shadow(c)]}>
              <T size={28}>{EMOJI[p[0]] ?? '🧺'}</T>
              <T v="extrabold" size={15}>{pick(p, lang)}</T>
              <T v="bold" size={12} color={n ? c.saffronD : c.ink2}>{n === 1 ? t('season.count1') : t('season.count', { n })}</T>
            </Pressable>
          );
        })}
      </View>

      <SectionHead title={sel ? t('season.with', { x: nameOf(sel) }) : t('season.cook')} action={sel ? t('season.showAll') : undefined} onAction={() => setSel(null)} />
      {data && !list.length ? (
        <T size={13} color={c.ink2}>{sel ? t('season.noneFor', { x: nameOf(sel) }) : t('season.none')}</T>
      ) : null}
      {list.map(({ r, uses }) => (
        <View key={r.id}>
          <RecipeRow r={r} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: -6, marginBottom: 12, paddingHorizontal: 6 }}>
            {uses.map(name => (
              <View key={name} style={{ backgroundColor: c.oliveL, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3 }}>
                <T v="bold" size={11} color={c.olive}>{EMOJI[name] ?? '🧺'} {nameOf(name)}</T>
              </View>
            ))}
          </View>
        </View>
      ))}
    </Screen>
  );
}
