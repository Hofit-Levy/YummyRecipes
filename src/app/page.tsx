"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  Camera,
  Clock,
  Link2,
  Plus,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import { listRecipes } from "@/lib/store";
import { Recipe } from "@/lib/types";
import { RecipeCard } from "@/components/RecipeCard";

const TIME_FILTERS = [
  { id: "all", label: "כל הזמנים", maxMinutes: Infinity },
  { id: "20", label: "עד 20 דק׳", maxMinutes: 20 },
  { id: "40", label: "עד 40 דק׳", maxMinutes: 40 },
  { id: "60", label: "עד שעה", maxMinutes: 60 },
] as const;

export default function HomePage() {
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [query, setQuery] = useState("");
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [timeFilter, setTimeFilter] = useState<(typeof TIME_FILTERS)[number]["id"]>("all");

  useEffect(() => {
    let active = true;
    listRecipes()
      .then((data) => {
        if (active) setRecipes(data);
      })
      .catch((err) => {
        if (active)
          setError(err instanceof Error ? err.message : "שגיאה בטעינת המתכונים");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const allTags = useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of recipes) {
      for (const t of r.tags) {
        counts.set(t, (counts.get(t) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([tag]) => tag);
  }, [recipes]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const maxTime =
      TIME_FILTERS.find((t) => t.id === timeFilter)?.maxMinutes ?? Infinity;

    return recipes.filter((r) => {
      if (selectedTag && !r.tags.includes(selectedTag)) return false;

      if (maxTime !== Infinity) {
        const total = (r.prep_minutes ?? 0) + (r.cook_minutes ?? 0);
        if (total === 0 || total > maxTime) return false;
      }

      if (!q) return true;
      const inTitle = r.title.toLowerCase().includes(q);
      const inDesc = (r.description ?? "").toLowerCase().includes(q);
      const inTags = r.tags.some((t) => t.toLowerCase().includes(q));
      const inIngredients = r.ingredients.some(
        (ing) =>
          ing.item.toLowerCase().includes(q) ||
          ing.raw_text.toLowerCase().includes(q)
      );
      return inTitle || inDesc || inTags || inIngredients;
    });
  }, [recipes, query, selectedTag, timeFilter]);

  const hasFilters = Boolean(query.trim() || selectedTag || timeFilter !== "all");

  return (
    <div className="space-y-6">
      {/* Header / Quick Capture Bar */}
      <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            המתכונים שלי
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            {recipes.length > 0
              ? `${recipes.length} מתכונים שמורים ומוכנים לבישול`
              : "התחילי לאסוף מתכונים מקישורים, צילומי מסך או הזנה ידנית"}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href="/recipes/new?mode=url"
            className="inline-flex items-center gap-1.5 rounded-full border border-border-warm bg-surface px-3.5 py-2 text-xs font-semibold text-ink transition hover:border-brand/50"
          >
            <Link2 className="h-3.5 w-3.5 text-brand" />
            ייבוא מקישור
          </Link>
          <Link
            href="/recipes/new?mode=screenshot"
            className="inline-flex items-center gap-1.5 rounded-full border border-border-warm bg-surface px-3.5 py-2 text-xs font-semibold text-ink transition hover:border-brand/50"
          >
            <Camera className="h-3.5 w-3.5 text-brand" />
            מצילום מסך
          </Link>
        </div>
      </section>

      {/* Search & Filters */}
      <section className="space-y-3">
        <div className="relative">
          <Search className="pointer-events-none absolute start-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="חיפוש לפי שם מתכון, מרכיב או תגית..."
            className="w-full rounded-2xl border border-border-warm bg-surface py-3 pe-10 ps-11 text-sm text-ink shadow-xs outline-none transition placeholder:text-ink-muted/80 focus:border-brand"
          />
          {query && (
            <button
              onClick={() => setQuery("")}
              className="absolute end-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-ink-muted hover:bg-surface-soft"
              aria-label="ניקוי חיפוש"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Time Filter */}
          <div className="inline-flex items-center gap-1 rounded-full border border-border-warm bg-surface p-1">
            <Clock className="ms-2 h-3.5 w-3.5 text-ink-muted" />
            <select
              value={timeFilter}
              onChange={(e) =>
                setTimeFilter(
                  e.target.value as (typeof TIME_FILTERS)[number]["id"]
                )
              }
              className="bg-transparent pe-2 py-0.5 text-xs font-semibold text-ink outline-none"
              aria-label="סינון לפי זמן הכנה"
            >
              {TIME_FILTERS.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label}
                </option>
              ))}
            </select>
          </div>

          {/* Tag Pills */}
          <div className="no-scrollbar flex flex-1 items-center gap-1.5 overflow-x-auto py-0.5">
            <button
              onClick={() => setSelectedTag(null)}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                selectedTag === null
                  ? "bg-ink text-white"
                  : "border border-border-warm bg-surface text-ink-muted hover:text-ink"
              }`}
            >
              הכל
            </button>
            {allTags.map((tag) => (
              <button
                key={tag}
                onClick={() =>
                  setSelectedTag((prev) => (prev === tag ? null : tag))
                }
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  selectedTag === tag
                    ? "bg-brand text-white"
                    : "border border-border-warm bg-surface text-ink-muted hover:border-brand/40 hover:text-ink"
                }`}
              >
                {tag}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Error */}
      {error && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Grid */}
      {loading ? (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="overflow-hidden rounded-2xl border border-border-warm bg-surface"
            >
              <div className="aspect-[4/3] animate-pulse bg-surface-soft" />
              <div className="space-y-2 p-4">
                <div className="h-5 w-2/3 animate-pulse rounded bg-surface-soft" />
                <div className="h-4 w-full animate-pulse rounded bg-surface-soft" />
              </div>
            </div>
          ))}
        </div>
      ) : filtered.length > 0 ? (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((recipe) => (
            <RecipeCard key={recipe.id} recipe={recipe} />
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-border-warm bg-surface/60 px-6 py-16 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-soft text-brand">
            <Sparkles className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-lg font-bold text-ink">
            {hasFilters ? "לא נמצאו מתכונים מתאימים" : "עדיין אין מתכונים"}
          </h2>
          <p className="mt-1 max-w-sm text-sm text-ink-muted">
            {hasFilters
              ? "נסי לשנות את מילת החיפוש או לנקות את המסננים."
              : "הדביקי קישור למתכון או העלי צילום מסך ונמיר אותו למתכון מסודר בעברית."}
          </p>
          {hasFilters ? (
            <button
              onClick={() => {
                setQuery("");
                setSelectedTag(null);
                setTimeFilter("all");
              }}
              className="mt-5 rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-white"
            >
              ניקוי סינונים
            </button>
          ) : (
            <Link
              href="/recipes/new"
              className="mt-5 inline-flex items-center gap-2 rounded-full bg-brand px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-hover"
            >
              <Plus className="h-4 w-4" />
              הוספת מתכון ראשון
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
