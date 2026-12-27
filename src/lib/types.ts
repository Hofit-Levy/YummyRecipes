export const AISLE_CATEGORIES = [
  "ירקות ופירות",
  "מוצרי חלב וביצים",
  "בשר, עוף ודגים",
  "מאפייה ולחמים",
  "יבשים ומזווה",
  "תבלינים, שמנים ורטבים",
  "קפואים",
  "שונות",
] as const;

export type AisleCategory = (typeof AISLE_CATEGORIES)[number];

export const SUGGESTED_TAGS = [
  "ארוחת ערב",
  "ארוחת צהריים",
  "ארוחת בוקר",
  "מהיר",
  "סלטים",
  "מרקים",
  "פסטות",
  "תוספות",
  "אפייה",
  "קינוחים",
  "בריא",
  "אירוח",
] as const;

export interface RecipeIngredient {
  id: string;
  position: number;
  raw_text: string;
  amount?: string | null;
  unit?: string | null;
  item: string;
  aisle_category: AisleCategory;
}

export interface RecipeStep {
  id: string;
  step_number: number;
  instruction: string;
  duration_minutes?: number | null;
}

export interface Recipe {
  id: string;
  title: string;
  description?: string | null;
  source_url?: string | null;
  image_url?: string | null;
  prep_minutes?: number | null;
  cook_minutes?: number | null;
  servings?: number | null;
  tags: string[];
  notes?: string | null;
  ingredients: RecipeIngredient[];
  steps: RecipeStep[];
  created_at: string;
  updated_at: string;
}

export interface RecipeDraft {
  title: string;
  description?: string;
  source_url?: string;
  image_url?: string;
  prep_minutes?: number | null;
  cook_minutes?: number | null;
  servings?: number | null;
  tags: string[];
  notes?: string;
  ingredients: Array<{
    raw_text: string;
    amount?: string;
    unit?: string;
    item: string;
    aisle_category: AisleCategory;
  }>;
  steps: Array<{
    step_number: number;
    instruction: string;
    duration_minutes?: number | null;
  }>;
}

export interface ShoppingListItem {
  id: string;
  item: string;
  amount?: string | null;
  unit?: string | null;
  aisle_category: AisleCategory;
  checked: boolean;
  recipe_id?: string | null;
  recipe_title?: string | null;
  created_at: string;
}

export function isAisleCategory(value: string): value is AisleCategory {
  return (AISLE_CATEGORIES as readonly string[]).includes(value);
}

export function normalizeAisle(value?: string | null): AisleCategory {
  if (value && isAisleCategory(value)) return value;
  return "שונות";
}

export function formatTotalMinutes(
  prep?: number | null,
  cook?: number | null
): string | null {
  const total = (prep ?? 0) + (cook ?? 0);
  if (total <= 0) return null;
  if (total < 60) return `${total} דק׳`;
  const hours = Math.floor(total / 60);
  const mins = total % 60;
  if (mins === 0) return hours === 1 ? "שעה" : `${hours} שע׳`;
  return `${hours}:${String(mins).padStart(2, "0")} שע׳`;
}

export function formatIngredientLine(ing: {
  amount?: string | null;
  unit?: string | null;
  item: string;
  raw_text?: string;
}): string {
  const parts = [ing.amount?.trim(), ing.unit?.trim(), ing.item?.trim()].filter(
    Boolean
  );
  if (parts.length > 0) return parts.join(" ");
  return ing.raw_text?.trim() || ing.item;
}

export function detectDurationMinutes(text: string): number | null {
  const hourMinMatch = text.match(/(\d+)\s*שעות?\s*(?:ו-?)?(\d+)?\s*(?:דקות|דק׳)?/);
  if (hourMinMatch) {
    const h = Number(hourMinMatch[1]);
    const m = hourMinMatch[2] ? Number(hourMinMatch[2]) : 0;
    const total = h * 60 + m;
    if (total > 0 && total <= 600) return total;
  }
  const singleHour = text.match(/חצי\s*שעה/);
  if (singleHour) return 30;
  const minMatch = text.match(/(\d+)\s*(?:-\s*\d+\s*)?(?:דקות|דקה|דק׳|דק')/);
  if (minMatch) {
    const m = Number(minMatch[1]);
    if (m > 0 && m <= 600) return m;
  }
  return null;
}

export function generateId(): string {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return "id-" + Math.random().toString(36).slice(2) + Date.now().toString(36);
}
