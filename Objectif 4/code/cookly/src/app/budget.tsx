// Budget week — give a budget in TND, people and diet; Cookly builds a balanced, costed week
// that reuses ingredients, then fills the planner and the shopping list in one tap.
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Arch } from '@/components/Dish';
import { Icon } from '@/components/Icon';
import { Button, Card, Chip, Field, Screen, Segmented, T, TopBar, requireMember } from '@/components/ui';
import * as repo from '@/db/repo';
import { applyWeekPlan, nutritionFor, recipeIngredientIds } from '@/db/smart';
import { planWeek, type Candidate, type WeekPlan } from '@/lib/budget';
import { useApp } from '@/lib/app';
import { addDays, isoDay, mondayOf } from '@/lib/dates';
import { dayLong, label } from '@/lib/i18n';
import type { Diet } from '@/lib/nutrition';
import { shadow } from '@/theme';

export default function Budget() {
  const { c, db, user, t, toast, refresh } = useApp();
  const [amount, setAmount] = useState('60');
  const [people, setPeople] = useState(2);
  const [meals, setMeals] = useState<'1' | '2'>('1');
  const [diet, setDiet] = useState<Diet>('any');
  const [week, setWeek] = useState<'0' | '1'>('1');
  const [plan, setPlan] = useState<WeekPlan | null>(null);
  const [pool, setPool] = useState<Candidate[] | null>(null);

  async function build() {
    let p = pool;
    if (!p) {
      const cards = await repo.listRecipes(db, user?.id ?? null);
      const ids = cards.map(r => r.id);
      const [nut, ing] = await Promise.all([nutritionFor(db, ids).catch(() => new Map()), recipeIngredientIds(db, ids)]);
      p = cards.map(r => ({ recipe: r, nut: nut.get(r.id), ingredients: ing.get(r.id) ?? [] }));
      setPool(p);
    }
    const budget = Number(amount.replace(',', '.')) || 0;
    setPlan(planWeek(p, { budget, people, mealsPerDay: meals === '2' ? 2 : 1, diet }));
  }

  async function apply() {
    if (!plan || 'error' in plan || !requireMember(user, toast, t('need.plan'))) return;
    const monday = addDays(mondayOf(new Date()), week === '1' ? 7 : 0);
    const skipped = await applyWeekPlan(db, user!.id, isoDay(monday), plan.meals.map(m => ({ day: isoDay(addDays(monday, m.day)), meal: m.meal, recipeId: m.recipe.id, servings: people })));
    refresh();
    toast(skipped ? t('budget.appliedSkipped', { n: skipped }) : t('budget.applied'));
    router.push('/kitchen?tab=planner');
  }

  const budgetNum = Number(amount.replace(',', '.')) || 0;
  return (
    <Screen bottomSpace={40}>
      <TopBar title={t('budget.title')} />
      <T size={13} color={c.ink2} style={{ marginTop: -8, marginBottom: 14 }}>{t('budget.sub')}</T>

      <Card>
        <Field label={t('budget.amount')} icon="wallet" value={amount} onChangeText={v => { setAmount(v); setPlan(null); }} keyboardType="decimal-pad" />
        <T v="label" style={{ marginBottom: 8 }}>{t('budget.people')}</T>
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 14 }}>
          {[1, 2, 3, 4, 5, 6].map(n => <Chip key={n} label={String(n)} active={people === n} onPress={() => { setPeople(n); setPlan(null); }} />)}
        </View>
        <T v="label" style={{ marginBottom: 8 }}>{t('budget.meals')}</T>
        <Segmented options={[{ key: '1', label: t('budget.oneMeal') }, { key: '2', label: t('budget.twoMeals') }]} value={meals} onChange={v => { setMeals(v); setPlan(null); }} style={{ marginBottom: 14 }} />
        <T v="label" style={{ marginBottom: 8 }}>{t('budget.diet')}</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
          {(['any', 'vegetarian', 'glutenFree', 'dairyFree'] as Diet[]).map(d => (
            <Chip key={d} label={t(d === 'any' ? 'diet.any' : d === 'vegetarian' ? 'diet.vegetarian' : d === 'glutenFree' ? 'diet.glutenFree' : 'diet.dairyFree')} active={diet === d} onPress={() => { setDiet(d); setPlan(null); }} />
          ))}
        </View>
        <Segmented options={[{ key: '0', label: t('common.thisWeek') }, { key: '1', label: t('common.nextWeek') }]} value={week} onChange={setWeek} style={{ marginBottom: 14 }} />
        <Button title={t('budget.build')} icon="sparkle" onPress={build} disabled={budgetNum <= 0} />
      </Card>

      {plan && 'error' in plan ? (
        <Card style={{ marginTop: 14, backgroundColor: c.harissaL }}>
          <T v="bold" size={14} color={c.harissa}>{plan.error === 'over' ? t('budget.over', { n: plan.cheapest }) : t('budget.noDiet')}</T>
        </Card>
      ) : null}

      {plan && !('error' in plan) ? (
        <>
          <View style={[{ backgroundColor: c.night, borderRadius: 26, padding: 18, marginTop: 16, gap: 10 }, shadow(c)]}>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
              <T v="bold" size={13} color={c.onNight}>{t('budget.total')}</T>
              <T v="display" size={30} color={c.onNight}>{plan.total.toFixed(1)} <T v="bold" size={14} color={c.onNight}>/ {budgetNum} TND</T></T>
            </View>
            <View style={{ height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.15)', overflow: 'hidden' }}>
              <View style={{ width: `${Math.min(100, (plan.total / budgetNum) * 100)}%`, height: '100%', backgroundColor: c.saffron }} />
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              <Pill text={t('budget.perDay', { n: plan.perPersonDay.toFixed(1) })} />
              {plan.avgKcal ? <Pill text={t('budget.kcal', { n: plan.avgKcal })} /> : null}
              {plan.avgProtein ? <Pill text={t('budget.protein', { n: plan.avgProtein })} /> : null}
              {plan.reused ? <Pill text={t('budget.reuse', { n: plan.reused })} /> : null}
            </View>
          </View>

          {Array.from({ length: 7 }, (_, d) => d).map(d => (
            <View key={d} style={{ marginTop: 14 }}>
              <T v="label" style={{ marginBottom: 6 }}>{dayLong(d)}</T>
              {plan.meals.filter(m => m.day === d).map(m => (
                <Card key={m.meal} onPress={() => router.push({ pathname: '/recipe/[id]', params: { id: String(m.recipe.id) } })} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, marginBottom: 8 }}>
                  <Arch dish={m.recipe.dish} tone={m.recipe.tone} coverUri={m.recipe.coverUri} seed={m.recipe.id} radiusBottom={12} style={{ width: 46, height: 52 }} />
                  <View style={{ flex: 1 }}>
                    <T v="label" color={c.saffronD}>{label('meal', m.meal)}{m.kcal ? ` · ${m.kcal} ${t('nut.kcal')}` : ''}</T>
                    <T v="display" size={15} lines={1}>{m.recipe.title}</T>
                  </View>
                  <T v="extrabold" size={14}>{m.cost.toFixed(1)}</T>
                </Card>
              ))}
            </View>
          ))}
          <Button title={t('budget.apply')} icon="cart" style={{ marginTop: 12 }} onPress={apply} />
          <View style={{ flexDirection: 'row', gap: 6, marginTop: 10, alignItems: 'center' }}>
            <Icon name="info" size={13} color={c.ink2} />
            <T size={11} color={c.ink2} style={{ flex: 1 }}>{t('budget.note')}</T>
          </View>
        </>
      ) : null}
    </Screen>
  );
}

function Pill({ text }: { text: string }) {
  return <View style={{ backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 }}><T v="bold" size={12} color="#FFEEDB">{text}</T></View>;
}
