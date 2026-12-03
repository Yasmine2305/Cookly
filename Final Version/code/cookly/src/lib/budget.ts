// Budget week planner: fills every meal of the week so that the total fits the budget,
// prefers well-rated recipes, reuses ingredients across meals (less waste, cheaper list),
// avoids repeating a dish too soon and keeps calories reasonable.
import type { MealType, RecipeCard } from '@/models';
import { fitsDiet, type Diet, type Nutrition } from './nutrition';

export type Candidate = { recipe: RecipeCard; nut?: Nutrition; ingredients: number[] };
export type PlannedMeal = { day: number; meal: MealType; recipe: RecipeCard; cost: number; kcal?: number };
export type WeekPlan = {
  meals: PlannedMeal[]; total: number; perPersonDay: number; avgKcal?: number; avgProtein?: number; reused: number;
} | { error: 'over'; cheapest: number } | { error: 'none' };

export function planWeek(pool: Candidate[], o: { budget: number; people: number; mealsPerDay: 1 | 2; diet: Diet; days?: number }): WeekPlan {
  const days = o.days ?? 7;
  const slots: { day: number; meal: MealType }[] = [];
  for (let d = 0; d < days; d++) {
    if (o.mealsPerDay === 2) slots.push({ day: d, meal: 'LUNCH' });
    slots.push({ day: d, meal: 'DINNER' });
  }
  const options = pool.filter(c => c.recipe.cost > 0 && fitsDiet(c.nut, o.diet) && c.recipe.category !== 'Desserts');
  if (!options.length) return { error: 'none' };
  const costOf = (c: Candidate) => c.recipe.cost * o.people;

  // the cheapest possible week (each dish at most every other meal)
  const cheap = [...options].sort((a, b) => costOf(a) - costOf(b));
  const cheapest = slots.reduce((sum, _, k) => sum + costOf(cheap[k % Math.min(cheap.length, 3)]!), 0);
  if (cheapest > o.budget) return { error: 'over', cheapest: Math.ceil(cheapest) };

  const chosen: PlannedMeal[] = [];
  const uses = new Map<number, number>();
  const have = new Map<number, number>(); // ingredient → number of chosen meals using it
  let left = o.budget;
  const maxUses = Math.max(2, Math.ceil(slots.length / options.length) + 1);

  slots.forEach((slot, k) => {
    const remainingSlots = slots.length - k;
    const target = left / remainingSlots;
    const recent = chosen.slice(-2).map(m => m.recipe.id);
    // what the rest of the week will cost at minimum if we pick this one
    const minRest = (remainingSlots - 1) * costOf(cheap[0]!);
    let best: { c: Candidate; score: number } | null = null;
    for (const c of options) {
      const cost = costOf(c);
      if (cost + minRest > left + 1e-6) continue;
      if (recent.includes(c.recipe.id) || (uses.get(c.recipe.id) ?? 0) >= maxUses) continue;
      const reuse = c.ingredients.filter(i => have.has(i)).length;
      const kcal = c.nut?.kcal;
      let score = (c.recipe.ratingCount ? c.recipe.rating : 3.5) * 1.2
        + Math.min(reuse, 5) * 0.35
        - Math.max(0, cost - target) / Math.max(1, target) * 3      // over the per-meal share
        - (uses.get(c.recipe.id) ?? 0) * 0.8                         // variety
        - (kcal ? Math.abs(kcal - (slot.meal === 'LUNCH' ? 700 : 600)) / 500 : 0);
      if (slot.meal === 'LUNCH' && c.recipe.timeMin > 60) score -= 0.5;
      if (!best || score > best.score) best = { c, score };
    }
    const pickC = best?.c ?? cheap.find(c => !recent.includes(c.recipe.id)) ?? cheap[0]!;
    const cost = Math.round(costOf(pickC) * 10) / 10;
    chosen.push({ ...slot, recipe: pickC.recipe, cost, kcal: pickC.nut?.kcal });
    uses.set(pickC.recipe.id, (uses.get(pickC.recipe.id) ?? 0) + 1);
    pickC.ingredients.forEach(i => have.set(i, (have.get(i) ?? 0) + 1));
    left -= cost;
  });

  const total = Math.round(chosen.reduce((a, m) => a + m.cost, 0) * 10) / 10;
  const withKcal = chosen.filter(m => m.kcal);
  const byId = new Map(pool.map(p => [p.recipe.id, p]));
  const proteins = chosen.map(m => byId.get(m.recipe.id)?.nut?.protein).filter((x): x is number => x != null);
  return {
    meals: chosen, total,
    perPersonDay: Math.round((total / o.people / days) * 10) / 10,
    avgKcal: withKcal.length ? Math.round((withKcal.reduce((a, m) => a + m.kcal!, 0) / withKcal.length) * o.mealsPerDay) : undefined,
    avgProtein: proteins.length ? Math.round((proteins.reduce((a, x) => a + x, 0) / proteins.length) * o.mealsPerDay) : undefined,
    reused: [...have.values()].filter(n => n >= 2).length,
  };
}
