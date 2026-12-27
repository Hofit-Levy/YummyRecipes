import Link from "next/link";
import { Clock, Users, UtensilsCrossed } from "lucide-react";
import { Recipe, formatTotalMinutes } from "@/lib/types";

export function RecipeCard({ recipe }: { recipe: Recipe }) {
  const totalTime = formatTotalMinutes(recipe.prep_minutes, recipe.cook_minutes);

  return (
    <Link
      href={`/recipes/${recipe.id}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-border-warm bg-surface shadow-[0_1px_2px_rgba(35,31,29,0.04)] transition duration-200 hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-md"
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-surface-soft">
        {recipe.image_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={recipe.image_url}
            alt={recipe.title}
            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
            loading="lazy"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-brand-soft to-surface-soft text-brand/70">
            <UtensilsCrossed className="h-10 w-10" />
          </div>
        )}

        {totalTime && (
          <span className="absolute start-3 top-3 inline-flex items-center gap-1 rounded-full bg-surface/92 px-2.5 py-1 text-xs font-semibold text-ink shadow-sm backdrop-blur">
            <Clock className="h-3.5 w-3.5 text-brand" />
            {totalTime}
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col p-4">
        <h2 className="line-clamp-2 text-base font-bold text-ink group-hover:text-brand transition">
          {recipe.title}
        </h2>

        {recipe.description && (
          <p className="mt-1 line-clamp-2 text-sm text-ink-muted">
            {recipe.description}
          </p>
        )}

        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-3">
          <div className="flex flex-wrap gap-1.5">
            {recipe.tags.slice(0, 3).map((tag) => (
              <span
                key={tag}
                className="rounded-full bg-surface-soft px-2.5 py-0.5 text-xs font-medium text-ink-muted"
              >
                {tag}
              </span>
            ))}
          </div>

          {recipe.servings && (
            <span className="inline-flex items-center gap-1 text-xs text-ink-muted">
              <Users className="h-3.5 w-3.5" />
              {recipe.servings}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}
