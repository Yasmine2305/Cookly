// Cookly domain model — TypeScript mirror of the Objective 4 class diagram.
import type { ArchTone } from '@/theme';
import { label } from '@/lib/i18n';

export type Difficulty = 'EASY' | 'MEDIUM' | 'HARD';
export type Visibility = 'PRIVATE' | 'PUBLIC';
export type MealType = 'BREAKFAST' | 'LUNCH' | 'DINNER' | 'SNACK';
export type NotificationType = 'NEW_COMMENT' | 'NEW_RATING' | 'NEW_FOLLOWER' | 'STEP_TIMER' | 'SHOPPING_REMINDER';
export const MEAL_TYPES: MealType[] = ['BREAKFAST', 'LUNCH', 'DINNER', 'SNACK'];
export const DIFFICULTIES: Difficulty[] = ['EASY', 'MEDIUM', 'HARD'];

export interface User {
  id: string; username: string; email: string; displayName: string; city?: string; bio?: string; color: string; role: 'MEMBER' | 'ADMIN'; createdAt: string;
  alerts: boolean; home: { lat: number; lng: number; label: string };
}

export interface Category { id: number; name: string; tone: ArchTone }

export interface RecipeCard {
  id: number; ownerId: string; ownerName: string; title: string;
  categoryId?: number; category?: string; categoryTone?: ArchTone;
  timeMin: number; cost: number; difficulty: Difficulty; visibility: Visibility; isFamily: boolean;
  dish: string; tone: ArchTone; coverUri?: string; rating: number; ratingCount: number; createdAt: string; isFav: boolean;
}

export interface RecipeLine { ingredientId: number; key: string; label: string; quantity: number | null; unit: string; position: number; inFridge: boolean }
export interface Step { position: number; instruction: string; timerSec: number }
export interface FamilyStory { cookName: string; story: string; region?: string }

export interface Recipe extends RecipeCard {
  description?: string; origin?: string; servings: number;
  ingredients: RecipeLine[]; steps: Step[]; family?: FamilyStory;
  ownerColor: string; ownerCity?: string; isFollowing: boolean; myRating: number;
}

export interface Comment {
  id: number; userId: string; author: string; color: string; content: string; photoUri?: string; photoDish?: string;
  createdAt: string; stars: number; likes: number; liked: boolean;
}

export interface Notification { id: number; type: NotificationType; title: string; body?: string; link?: string; read: boolean; createdAt: string }
export interface FridgeItem { ingredientId: number; key: string; name: string; color: string }
export interface RecipeMatch { recipe: RecipeCard; pct: number; missing: string[] }
export interface PlanEntry { id: number; day: string; mealType: MealType; servings: number; recipe: RecipeCard }
export interface ShoppingItem { id: number; name: string; quantity: number | null; unit: string; aisle: string; price: number; checked: boolean; fromPlan: boolean }

/* ---------- create / edit form ---------- */
export interface DraftLine { quantity: string; unit: string; name: string }
export interface DraftStep { text: string; timerMin: string }
export interface RecipeDraft {
  title: string; description: string; categoryId?: number; timeMin: string; servings: string; cost: string;
  difficulty: Difficulty; visibility: Visibility; isFamily: boolean; cookName: string; story: string; region: string;
  lines: DraftLine[]; steps: DraftStep[]; coverUri?: string;
}
export type DraftField = 'title' | 'lines' | 'steps' | 'servings' | 'timeMin' | 'family';

/** Acceptance criteria: a recipe needs a title, ingredients and steps (plus the family story when flagged). */
export function validateDraft(d: RecipeDraft): DraftField[] {
  const e: DraftField[] = [];
  const num = (v: string) => Number(v.replace(',', '.'));
  if (!d.title.trim()) e.push('title');
  if (!d.lines.some(l => l.name.trim())) e.push('lines');
  if (!d.steps.some(s => s.text.trim())) e.push('steps');
  if (!(num(d.servings) > 0)) e.push('servings');
  if (!(num(d.timeMin) > 0)) e.push('timeMin');
  if (d.isFamily && (!d.cookName.trim() || !d.story.trim())) e.push('family');
  return e;
}

/** Recipe.scale(): quantities for `servings` people. */
export function scaleQty(q: number | null, from: number, to: number) {
  if (q == null) return null;
  const v = (q * to) / from;
  return Math.round(v * 10) / 10;
}

export const fmtQty = (q: number | null, rawUnit: string) => {
  const unit = rawUnit ? label('unit', rawUnit) : rawUnit;
  if (q == null) return unit;
  const s = Number.isInteger(q) ? String(q) : q === 0.5 ? '½' : q.toFixed(1).replace(/\.0$/, '');
  return unit ? `${s} ${unit}` : s;
};

export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
export const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]!.toUpperCase()).join('');
