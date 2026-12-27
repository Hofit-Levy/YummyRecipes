"use client";

import { createClient } from "./supabase/client";
import { isSupabaseConfigured } from "./supabase/config";
import { SEED_RECIPES, SEED_SHOPPING } from "./seed-data";
import {
  AisleCategory,
  Recipe,
  RecipeDraft,
  ShoppingListItem,
  generateId,
  normalizeAisle,
} from "./types";

const RECIPES_KEY = "yummy_recipes_v2";
const SHOPPING_KEY = "yummy_shopping_v2";

function clearLegacySeeds(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem("yummy_recipes_v1");
    window.localStorage.removeItem("yummy_shopping_v1");
  } catch {
    // Ignore storage errors
  }
}

function readLocal<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    clearLegacySeeds();
    const raw = window.localStorage.getItem(key);
    if (!raw) {
      window.localStorage.setItem(key, JSON.stringify(fallback));
      return fallback;
    }
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeLocal<T>(key: string, value: T): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(key, JSON.stringify(value));
}

export function isLocalMode(): boolean {
  return !isSupabaseConfigured();
}

// -----------------------------------------------------------------------------
// Recipes CRUD
// -----------------------------------------------------------------------------
export async function listRecipes(): Promise<Recipe[]> {
  if (isLocalMode()) {
    const items = readLocal<Recipe[]>(RECIPES_KEY, SEED_RECIPES);
    return [...items].sort((a, b) => b.created_at.localeCompare(a.created_at));
  }

  const supabase = createClient();
  const { data, error } = await supabase
    .from("recipes")
    .select(
      `
      *,
      recipe_ingredients (*),
      recipe_steps (*)
    `
    )
    .order("created_at", { ascending: false });

  if (error) throw new Error(error.message);

  return (data ?? []).map((row: Record<string, unknown>) => mapRecipeRow(row));
}

export async function getRecipe(id: string): Promise<Recipe | null> {
  if (isLocalMode()) {
    const items = readLocal<Recipe[]>(RECIPES_KEY, SEED_RECIPES);
    return items.find((r) => r.id === id) ?? null;
  }

  const supabase = createClient();
  const { data, error } = await supabase
    .from("recipes")
    .select(
      `
      *,
      recipe_ingredients (*),
      recipe_steps (*)
    `
    )
    .eq("id", id)
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!data) return null;
  return mapRecipeRow(data as Record<string, unknown>);
}

export async function createRecipe(draft: RecipeDraft): Promise<Recipe> {
  const now = new Date().toISOString();

  if (isLocalMode()) {
    const recipe: Recipe = {
      id: generateId(),
      title: draft.title.trim(),
      description: draft.description?.trim() || null,
      source_url: draft.source_url?.trim() || null,
      image_url: draft.image_url?.trim() || null,
      prep_minutes: draft.prep_minutes ?? null,
      cook_minutes: draft.cook_minutes ?? null,
      servings: draft.servings ?? null,
      tags: draft.tags.map((t) => t.trim()).filter(Boolean),
      notes: draft.notes?.trim() || null,
      ingredients: draft.ingredients.map((ing, idx) => ({
        id: generateId(),
        position: idx,
        raw_text: ing.raw_text.trim() || ing.item.trim(),
        amount: ing.amount?.trim() || null,
        unit: ing.unit?.trim() || null,
        item: ing.item.trim(),
        aisle_category: normalizeAisle(ing.aisle_category),
      })),
      steps: draft.steps.map((st, idx) => ({
        id: generateId(),
        step_number: idx + 1,
        instruction: st.instruction.trim(),
        duration_minutes: st.duration_minutes ?? null,
      })),
      created_at: now,
      updated_at: now,
    };

    const items = readLocal<Recipe[]>(RECIPES_KEY, SEED_RECIPES);
    writeLocal(RECIPES_KEY, [recipe, ...items]);
    return recipe;
  }

  const supabase = createClient();
  const { data: userData } = await supabase.auth.getUser();
  const userId = userData.user?.id;
  if (!userId) throw new Error("נדרשת התחברות כדי לשמור מתכון");

  const { data: inserted, error } = await supabase
    .from("recipes")
    .insert({
      user_id: userId,
      title: draft.title.trim(),
      description: draft.description?.trim() || null,
      source_url: draft.source_url?.trim() || null,
      image_url: draft.image_url?.trim() || null,
      prep_minutes: draft.prep_minutes ?? null,
      cook_minutes: draft.cook_minutes ?? null,
      servings: draft.servings ?? null,
      tags: draft.tags.map((t) => t.trim()).filter(Boolean),
      notes: draft.notes?.trim() || null,
    })
    .select("*")
    .single();

  if (error || !inserted) throw new Error(error?.message || "שגיאה בשמירת המתכון");

  const recipeId = inserted.id as string;

  if (draft.ingredients.length > 0) {
    const { error: ingErr } = await supabase.from("recipe_ingredients").insert(
      draft.ingredients.map((ing, idx) => ({
        recipe_id: recipeId,
        user_id: userId,
        position: idx,
        raw_text: ing.raw_text.trim() || ing.item.trim(),
        amount: ing.amount?.trim() || null,
        unit: ing.unit?.trim() || null,
        item: ing.item.trim(),
        aisle_category: normalizeAisle(ing.aisle_category),
      }))
    );
    if (ingErr) throw new Error(ingErr.message);
  }

  if (draft.steps.length > 0) {
    const { error: stepErr } = await supabase.from("recipe_steps").insert(
      draft.steps.map((st, idx) => ({
        recipe_id: recipeId,
        user_id: userId,
        step_number: idx + 1,
        instruction: st.instruction.trim(),
        duration_minutes: st.duration_minutes ?? null,
      }))
    );
    if (stepErr) throw new Error(stepErr.message);
  }

  const full = await getRecipe(recipeId);
  if (!full) throw new Error("המתכון נשמר אך לא נמצא");
  return full;
}

export async function updateRecipe(
  id: string,
  draft: RecipeDraft
): Promise<Recipe> {
  const now = new Date().toISOString();

  if (isLocalMode()) {
    const items = readLocal<Recipe[]>(RECIPES_KEY, SEED_RECIPES);
    const existing = items.find((r) => r.id === id);
    if (!existing) throw new Error("המתכון לא נמצא");

    const updated: Recipe = {
      ...existing,
      title: draft.title.trim(),
      description: draft.description?.trim() || null,
      source_url: draft.source_url?.trim() || null,
      image_url: draft.image_url?.trim() || null,
      prep_minutes: draft.prep_minutes ?? null,
      cook_minutes: draft.cook_minutes ?? null,
      servings: draft.servings ?? null,
      tags: draft.tags.map((t) => t.trim()).filter(Boolean),
      notes: draft.notes?.trim() || null,
      ingredients: draft.ingredients.map((ing, idx) => ({
        id: generateId(),
        position: idx,
        raw_text: ing.raw_text.trim() || ing.item.trim(),
        amount: ing.amount?.trim() || null,
        unit: ing.unit?.trim() || null,
        item: ing.item.trim(),
        aisle_category: normalizeAisle(ing.aisle_category),
      })),
      steps: draft.steps.map((st, idx) => ({
        id: generateId(),
        step_number: idx + 1,
        instruction: st.instruction.trim(),
        duration_minutes: st.duration_minutes ?? null,
      })),
      updated_at: now,
    };

    writeLocal(
      RECIPES_KEY,
      items.map((r) => (r.id === id ? updated : r))
    );
    return updated;
  }

  const supabase = createClient();
  const { data: userData } = await supabase.auth.getUser();
  const userId = userData.user?.id;
  if (!userId) throw new Error("נדרשת התחברות");

  const { error } = await supabase
    .from("recipes")
    .update({
      title: draft.title.trim(),
      description: draft.description?.trim() || null,
      source_url: draft.source_url?.trim() || null,
      image_url: draft.image_url?.trim() || null,
      prep_minutes: draft.prep_minutes ?? null,
      cook_minutes: draft.cook_minutes ?? null,
      servings: draft.servings ?? null,
      tags: draft.tags.map((t) => t.trim()).filter(Boolean),
      notes: draft.notes?.trim() || null,
    })
    .eq("id", id);

  if (error) throw new Error(error.message);

  await supabase.from("recipe_ingredients").delete().eq("recipe_id", id);
  await supabase.from("recipe_steps").delete().eq("recipe_id", id);

  if (draft.ingredients.length > 0) {
    const { error: ingErr } = await supabase.from("recipe_ingredients").insert(
      draft.ingredients.map((ing, idx) => ({
        recipe_id: id,
        user_id: userId,
        position: idx,
        raw_text: ing.raw_text.trim() || ing.item.trim(),
        amount: ing.amount?.trim() || null,
        unit: ing.unit?.trim() || null,
        item: ing.item.trim(),
        aisle_category: normalizeAisle(ing.aisle_category),
      }))
    );
    if (ingErr) throw new Error(ingErr.message);
  }

  if (draft.steps.length > 0) {
    const { error: stepErr } = await supabase.from("recipe_steps").insert(
      draft.steps.map((st, idx) => ({
        recipe_id: id,
        user_id: userId,
        step_number: idx + 1,
        instruction: st.instruction.trim(),
        duration_minutes: st.duration_minutes ?? null,
      }))
    );
    if (stepErr) throw new Error(stepErr.message);
  }

  const full = await getRecipe(id);
  if (!full) throw new Error("המתכון לא נמצא");
  return full;
}

export async function deleteRecipe(id: string): Promise<void> {
  if (isLocalMode()) {
    const items = readLocal<Recipe[]>(RECIPES_KEY, SEED_RECIPES);
    writeLocal(
      RECIPES_KEY,
      items.filter((r) => r.id !== id)
    );
    return;
  }

  const supabase = createClient();
  const { error } = await supabase.from("recipes").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

export async function uploadRecipeImage(file: File): Promise<string> {
  if (isLocalMode()) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = () => reject(new Error("שגיאה בקריאת התמונה"));
      reader.readAsDataURL(file);
    });
  }

  const supabase = createClient();
  const { data: userData } = await supabase.auth.getUser();
  const userId = userData.user?.id;
  if (!userId) throw new Error("נדרשת התחברות");

  const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
  const path = `${userId}/${generateId()}.${ext}`;

  const { error } = await supabase.storage
    .from("recipe-images")
    .upload(path, file, { cacheControl: "3600", upsert: false });

  if (error) throw new Error(error.message);

  const { data } = supabase.storage.from("recipe-images").getPublicUrl(path);
  return data.publicUrl;
}

// -----------------------------------------------------------------------------
// Shopping List CRUD
// -----------------------------------------------------------------------------
export async function listShoppingItems(): Promise<ShoppingListItem[]> {
  if (isLocalMode()) {
    return readLocal<ShoppingListItem[]>(SHOPPING_KEY, SEED_SHOPPING);
  }

  const supabase = createClient();
  const { data, error } = await supabase
    .from("shopping_list_items")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) throw new Error(error.message);
  return (data ?? []).map((row) => ({
    ...row,
    aisle_category: normalizeAisle(row.aisle_category),
  })) as ShoppingListItem[];
}

export async function addShoppingItems(
  newItems: Array<{
    item: string;
    amount?: string | null;
    unit?: string | null;
    aisle_category?: AisleCategory;
    recipe_id?: string | null;
    recipe_title?: string | null;
  }>
): Promise<ShoppingListItem[]> {
  const now = new Date().toISOString();

  if (isLocalMode()) {
    const existing = readLocal<ShoppingListItem[]>(SHOPPING_KEY, SEED_SHOPPING);
    const created: ShoppingListItem[] = [];

    for (const incoming of newItems) {
      const cleanItem = incoming.item.trim();
      if (!cleanItem) continue;
      // Avoid duplicate unchecked items with identical normalized name
      const dup = existing.find(
        (e) =>
          !e.checked && e.item.trim().toLowerCase() === cleanItem.toLowerCase()
      );
      if (dup) {
        if (!dup.amount && incoming.amount) dup.amount = incoming.amount;
        if (!dup.unit && incoming.unit) dup.unit = incoming.unit;
        continue;
      }
      created.push({
        id: generateId(),
        item: cleanItem,
        amount: incoming.amount?.trim() || null,
        unit: incoming.unit?.trim() || null,
        aisle_category: normalizeAisle(incoming.aisle_category),
        checked: false,
        recipe_id: incoming.recipe_id ?? null,
        recipe_title: incoming.recipe_title ?? null,
        created_at: now,
      });
    }

    const merged = [...created, ...existing];
    writeLocal(SHOPPING_KEY, merged);
    return merged;
  }

  const supabase = createClient();
  const { data: userData } = await supabase.auth.getUser();
  const userId = userData.user?.id;
  if (!userId) throw new Error("נדרשת התחברות");

  const existing = await listShoppingItems();
  const toInsert = [];

  for (const incoming of newItems) {
    const cleanItem = incoming.item.trim();
    if (!cleanItem) continue;
    const dup = existing.find(
      (e) =>
        !e.checked && e.item.trim().toLowerCase() === cleanItem.toLowerCase()
    );
    if (dup) continue;
    toInsert.push({
      user_id: userId,
      item: cleanItem,
      amount: incoming.amount?.trim() || null,
      unit: incoming.unit?.trim() || null,
      aisle_category: normalizeAisle(incoming.aisle_category),
      checked: false,
      recipe_id: incoming.recipe_id ?? null,
      recipe_title: incoming.recipe_title ?? null,
    });
  }

  if (toInsert.length > 0) {
    const { error } = await supabase
      .from("shopping_list_items")
      .insert(toInsert);
    if (error) throw new Error(error.message);
  }

  return listShoppingItems();
}

export async function toggleShoppingItem(
  id: string,
  checked: boolean
): Promise<void> {
  if (isLocalMode()) {
    const existing = readLocal<ShoppingListItem[]>(SHOPPING_KEY, SEED_SHOPPING);
    writeLocal(
      SHOPPING_KEY,
      existing.map((i) => (i.id === id ? { ...i, checked } : i))
    );
    return;
  }

  const supabase = createClient();
  const { error } = await supabase
    .from("shopping_list_items")
    .update({ checked })
    .eq("id", id);
  if (error) throw new Error(error.message);
}

export async function deleteShoppingItem(id: string): Promise<void> {
  if (isLocalMode()) {
    const existing = readLocal<ShoppingListItem[]>(SHOPPING_KEY, SEED_SHOPPING);
    writeLocal(
      SHOPPING_KEY,
      existing.filter((i) => i.id !== id)
    );
    return;
  }

  const supabase = createClient();
  const { error } = await supabase
    .from("shopping_list_items")
    .delete()
    .eq("id", id);
  if (error) throw new Error(error.message);
}

export async function clearCheckedShoppingItems(): Promise<void> {
  if (isLocalMode()) {
    const existing = readLocal<ShoppingListItem[]>(SHOPPING_KEY, SEED_SHOPPING);
    writeLocal(
      SHOPPING_KEY,
      existing.filter((i) => !i.checked)
    );
    return;
  }

  const supabase = createClient();
  const { error } = await supabase
    .from("shopping_list_items")
    .delete()
    .eq("checked", true);
  if (error) throw new Error(error.message);
}

// -----------------------------------------------------------------------------
// Row Mapper
// -----------------------------------------------------------------------------
function mapRecipeRow(row: Record<string, unknown>): Recipe {
  const rawIngredients = (row.recipe_ingredients as Array<Record<string, unknown>>) ?? [];
  const rawSteps = (row.recipe_steps as Array<Record<string, unknown>>) ?? [];

  return {
    id: String(row.id),
    title: String(row.title ?? ""),
    description: (row.description as string | null) ?? null,
    source_url: (row.source_url as string | null) ?? null,
    image_url: (row.image_url as string | null) ?? null,
    prep_minutes: (row.prep_minutes as number | null) ?? null,
    cook_minutes: (row.cook_minutes as number | null) ?? null,
    servings: (row.servings as number | null) ?? null,
    tags: Array.isArray(row.tags) ? (row.tags as string[]) : [],
    notes: (row.notes as string | null) ?? null,
    ingredients: rawIngredients
      .map((ing) => ({
        id: String(ing.id),
        position: Number(ing.position ?? 0),
        raw_text: String(ing.raw_text ?? ""),
        amount: (ing.amount as string | null) ?? null,
        unit: (ing.unit as string | null) ?? null,
        item: String(ing.item ?? ""),
        aisle_category: normalizeAisle(ing.aisle_category as string | null),
      }))
      .sort((a, b) => a.position - b.position),
    steps: rawSteps
      .map((st) => ({
        id: String(st.id),
        step_number: Number(st.step_number ?? 1),
        instruction: String(st.instruction ?? ""),
        duration_minutes: (st.duration_minutes as number | null) ?? null,
      }))
      .sort((a, b) => a.step_number - b.step_number),
    created_at: String(row.created_at ?? ""),
    updated_at: String(row.updated_at ?? ""),
  };
}
