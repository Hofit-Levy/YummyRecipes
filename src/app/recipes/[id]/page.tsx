"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  Check,
  Clock,
  ExternalLink,
  Flame,
  Loader2,
  Pencil,
  ShoppingBasket,
  Timer,
  Trash2,
  Users,
  UtensilsCrossed,
} from "lucide-react";
import {
  addShoppingItems,
  deleteRecipe,
  getRecipe,
} from "@/lib/store";
import {
  Recipe,
  formatIngredientLine,
  formatTotalMinutes,
} from "@/lib/types";

export default function RecipeDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [checkedIds, setCheckedIds] = useState<Set<string>>(new Set());
  const [addingToCart, setAddingToCart] = useState(false);
  const [cartFeedback, setCartFeedback] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let active = true;
    getRecipe(params.id)
      .then((data) => {
        if (!active) return;
        setRecipe(data);
        if (!data) setError("המתכון לא נמצא");
      })
      .catch((err) => {
        if (active)
          setError(err instanceof Error ? err.message : "שגיאה בטעינת המתכון");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [params.id]);

  function toggleIngredient(id: string) {
    setCheckedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function handleAddToShopping() {
    if (!recipe) return;
    setAddingToCart(true);
    setCartFeedback(null);
    try {
      // If user checked specific ingredients, add the unchecked ones (what they need to buy), otherwise add all
      const itemsToAdd =
        checkedIds.size > 0
          ? recipe.ingredients.filter((ing) => !checkedIds.has(ing.id))
          : recipe.ingredients;

      if (itemsToAdd.length === 0) {
        setCartFeedback("כל המרכיבים כבר סומנו שיש לך בבית!");
        return;
      }

      await addShoppingItems(
        itemsToAdd.map((ing) => ({
          item: ing.item,
          amount: ing.amount,
          unit: ing.unit,
          aisle_category: ing.aisle_category,
          recipe_id: recipe.id,
          recipe_title: recipe.title,
        }))
      );

      setCartFeedback(`נוספו ${itemsToAdd.length} מרכיבים לרשימת הקניות`);
    } catch (err) {
      setCartFeedback(
        err instanceof Error ? err.message : "שגיאה בהוספה לרשימה"
      );
    } finally {
      setAddingToCart(false);
    }
  }

  async function handleDelete() {
    if (!recipe) return;
    const confirmed = window.confirm(`למחוק את "${recipe.title}" לצמיתות?`);
    if (!confirmed) return;
    setDeleting(true);
    try {
      await deleteRecipe(recipe.id);
      router.push("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "שגיאה במחיקת המתכון");
      setDeleting(false);
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center py-24">
        <Loader2 className="h-7 w-7 animate-spin text-brand" />
      </div>
    );
  }

  if (!recipe || error) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-border-warm bg-surface p-8 text-center">
        <p className="text-base font-bold text-ink">{error || "המתכון לא נמצא"}</p>
        <Link
          href="/"
          className="mt-4 inline-flex items-center gap-2 rounded-full bg-brand px-5 py-2 text-sm font-semibold text-white"
        >
          חזרה למתכונים
        </Link>
      </div>
    );
  }

  const totalTime = formatTotalMinutes(recipe.prep_minutes, recipe.cook_minutes);

  return (
    <article className="mx-auto max-w-4xl space-y-6">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-2">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium text-ink-muted transition hover:bg-surface-soft hover:text-ink"
        >
          <ArrowRight className="h-4 w-4" />
          כל המתכונים
        </Link>

        <div className="flex items-center gap-1.5">
          <Link
            href={`/recipes/${recipe.id}/edit`}
            className="inline-flex items-center gap-1.5 rounded-full border border-border-warm bg-surface px-3.5 py-1.5 text-xs font-semibold text-ink transition hover:border-brand/50"
          >
            <Pencil className="h-3.5 w-3.5" />
            עריכה
          </Link>
          <button
            onClick={handleDelete}
            disabled={deleting}
            className="inline-flex items-center justify-center rounded-full border border-border-warm bg-surface p-2 text-ink-muted transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
            aria-label="מחיקת מתכון"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Hero Card */}
      <div className="overflow-hidden rounded-3xl border border-border-warm bg-surface shadow-xs">
        <div className="grid grid-cols-1 md:grid-cols-12">
          <div className="relative aspect-[16/10] bg-surface-soft md:col-span-5 md:aspect-auto md:min-h-[280px]">
            {recipe.image_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={recipe.image_url}
                alt={recipe.title}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full min-h-[220px] w-full items-center justify-center bg-gradient-to-br from-brand-soft to-surface-soft text-brand/60">
                <UtensilsCrossed className="h-14 w-14" />
              </div>
            )}
          </div>

          <div className="flex flex-col justify-between p-6 md:col-span-7">
            <div className="space-y-3">
              {recipe.tags.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {recipe.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full bg-brand-soft px-2.5 py-0.5 text-xs font-semibold text-brand"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}

              <h1 className="text-2xl font-extrabold leading-tight text-ink sm:text-3xl">
                {recipe.title}
              </h1>

              {recipe.description && (
                <p className="text-sm leading-relaxed text-ink-muted">
                  {recipe.description}
                </p>
              )}

              <div className="flex flex-wrap gap-4 pt-2 text-sm text-ink-muted">
                {totalTime && (
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="h-4 w-4 text-brand" />
                    סה״כ {totalTime}
                  </span>
                )}
                {recipe.servings && (
                  <span className="inline-flex items-center gap-1.5">
                    <Users className="h-4 w-4 text-brand" />
                    {recipe.servings} מנות
                  </span>
                )}
                {recipe.source_url && (
                  <a
                    href={recipe.source_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-brand underline-offset-4 hover:underline"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    למתכון המקורי
                  </a>
                )}
              </div>
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href={`/recipes/${recipe.id}/cook`}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-brand px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-brand-hover sm:flex-initial"
              >
                <Flame className="h-4 w-4" />
                מצב בישול
              </Link>

              <button
                onClick={handleAddToShopping}
                disabled={addingToCart}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-full border border-olive/30 bg-olive-soft px-5 py-3 text-sm font-bold text-olive transition hover:bg-olive/15 disabled:opacity-60 sm:flex-initial"
              >
                {addingToCart ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ShoppingBasket className="h-4 w-4" />
                )}
                {checkedIds.size > 0
                  ? `הוספת החסרים (${recipe.ingredients.length - checkedIds.size})`
                  : "הוספה לרשימת קניות"}
              </button>
            </div>

            {cartFeedback && (
              <div className="mt-3 flex items-center justify-between gap-2 rounded-xl bg-olive-soft/70 px-3.5 py-2 text-xs font-semibold text-olive">
                <span>{cartFeedback}</span>
                <Link href="/shopping" className="underline">
                  לרשימה
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Content Columns */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Ingredients */}
        <section className="rounded-3xl border border-border-warm bg-surface p-6 shadow-xs lg:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-extrabold text-ink">מרכיבים</h2>
            <span className="text-xs font-medium text-ink-muted">
              {recipe.ingredients.length} פריטים
            </span>
          </div>
          <p className="mb-3 text-xs text-ink-muted">
            סמני מה שכבר יש בבית כדי להוסיף לקניות רק את החסרים.
          </p>

          <ul className="divide-y divide-border-warm/60">
            {recipe.ingredients.map((ing) => {
              const isChecked = checkedIds.has(ing.id);
              return (
                <li key={ing.id}>
                  <button
                    type="button"
                    onClick={() => toggleIngredient(ing.id)}
                    className="flex w-full items-start gap-3 py-3 text-start transition hover:bg-cream/60"
                  >
                    <span
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition ${
                        isChecked
                          ? "border-olive bg-olive text-white"
                          : "border-border-warm bg-surface"
                      }`}
                    >
                      {isChecked && <Check className="h-3.5 w-3.5" />}
                    </span>
                    <span
                      className={`text-sm leading-snug ${
                        isChecked ? "text-ink-muted line-through" : "text-ink"
                      }`}
                    >
                      {formatIngredientLine(ing)}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        {/* Steps */}
        <section className="space-y-4 rounded-3xl border border-border-warm bg-surface p-6 shadow-xs lg:col-span-7">
          <h2 className="text-lg font-extrabold text-ink">אופן ההכנה</h2>

          <ol className="space-y-4">
            {recipe.steps.map((step) => (
              <li
                key={step.id}
                className="flex items-start gap-4 rounded-2xl bg-cream/60 p-4"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand text-xs font-extrabold text-white">
                  {step.step_number}
                </span>
                <div className="space-y-1.5">
                  <p className="text-[15px] leading-relaxed text-ink">
                    {step.instruction}
                  </p>
                  {step.duration_minutes && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-surface px-2.5 py-0.5 text-xs font-semibold text-brand shadow-xs">
                      <Timer className="h-3 w-3" />
                      {step.duration_minutes} דק׳
                    </span>
                  )}
                </div>
              </li>
            ))}
          </ol>

          {recipe.notes && (
            <div className="mt-4 rounded-2xl border border-brand/20 bg-brand-soft/40 p-4">
              <h3 className="text-sm font-bold text-brand">הערות וטיפים</h3>
              <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-ink">
                {recipe.notes}
              </p>
            </div>
          )}
        </section>
      </div>
    </article>
  );
}
