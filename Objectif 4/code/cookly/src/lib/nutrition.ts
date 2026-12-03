// Nutrition & diet facts computed from the ingredients (values per 100 g in the database).

export type IngredientFacts = { kcal: number; protein: number; carbs: number; fat: number; unitG: number; tags: string[] };
export type Line = { quantity: number | null; unit: string; facts: IngredientFacts };
export type Nutrition = {
  kcal: number; protein: number; carbs: number; fat: number;
  vegetarian: boolean; glutenFree: boolean; dairyFree: boolean; allergens: string[];
};

const UNIT_G: Record<string, number> = {
  g: 1, gr: 1, gram: 1, grams: 1, kg: 1000, ml: 1, cl: 10, dl: 100, l: 1000,
  tbsp: 15, cs: 15, 'c.à.s': 15, tsp: 5, cc: 5, 'c.à.c': 5, cup: 240, tasse: 240, pinch: 0.5, pincée: 0.5,
};
const ALLERGENS = ['gluten', 'dairy', 'egg', 'fish', 'nuts'] as const;

/** Grams of one recipe line: weight/volume units convert, pieces use the ingredient's piece weight. */
export function grams(quantity: number | null, unit: string, unitG: number) {
  const u = unit.trim().toLowerCase();
  const q = quantity ?? (UNIT_G[u] ? 0 : 0.5); // "a little" of an unmeasured piece
  if (UNIT_G[u] !== undefined) return q * UNIT_G[u]!;
  return q * unitG; // '', pieces, slices, cloves, bunch, can…
}

/** Nutrition of one serving + diet flags. */
export function nutrition(lines: Line[], servings: number): Nutrition {
  const sum = { kcal: 0, protein: 0, carbs: 0, fat: 0 };
  const tags = new Set<string>();
  for (const l of lines) {
    const g = grams(l.quantity, l.unit, l.facts.unitG);
    sum.kcal += (l.facts.kcal * g) / 100;
    sum.protein += (l.facts.protein * g) / 100;
    sum.carbs += (l.facts.carbs * g) / 100;
    sum.fat += (l.facts.fat * g) / 100;
    l.facts.tags.forEach(x => tags.add(x));
  }
  const s = Math.max(1, servings);
  return {
    kcal: Math.round(sum.kcal / s), protein: Math.round(sum.protein / s), carbs: Math.round(sum.carbs / s), fat: Math.round(sum.fat / s),
    vegetarian: !tags.has('meat') && !tags.has('fish'), glutenFree: !tags.has('gluten'), dairyFree: !tags.has('dairy'),
    allergens: ALLERGENS.filter(a => tags.has(a)),
  };
}

export type Diet = 'any' | 'vegetarian' | 'glutenFree' | 'dairyFree';
export const fitsDiet = (n: Nutrition | undefined, d: Diet) => d === 'any' || (!!n && n[d]);
