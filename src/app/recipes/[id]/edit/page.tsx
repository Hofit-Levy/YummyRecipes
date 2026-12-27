"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { getRecipe, updateRecipe } from "@/lib/store";
import { RecipeDraft } from "@/lib/types";
import { RecipeEditor } from "@/components/RecipeEditor";

export default function EditRecipePage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [draft, setDraft] = useState<RecipeDraft | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getRecipe(params.id)
      .then((recipe) => {
        if (!active) return;
        if (!recipe) {
          setError("המתכון לא נמצא");
          return;
        }
        setDraft({
          title: recipe.title,
          description: recipe.description || "",
          source_url: recipe.source_url || "",
          image_url: recipe.image_url || "",
          prep_minutes: recipe.prep_minutes ?? null,
          cook_minutes: recipe.cook_minutes ?? null,
          servings: recipe.servings ?? null,
          tags: recipe.tags,
          notes: recipe.notes || "",
          ingredients: recipe.ingredients.map((ing) => ({
            raw_text: ing.raw_text,
            amount: ing.amount || "",
            unit: ing.unit || "",
            item: ing.item,
            aisle_category: ing.aisle_category,
          })),
          steps: recipe.steps.map((st) => ({
            step_number: st.step_number,
            instruction: st.instruction,
            duration_minutes: st.duration_minutes ?? null,
          })),
        });
      })
      .catch((err) => {
        if (active)
          setError(err instanceof Error ? err.message : "שגיאה בטעינה");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [params.id]);

  if (loading) {
    return (
      <div className="flex justify-center py-24">
        <Loader2 className="h-7 w-7 animate-spin text-brand" />
      </div>
    );
  }

  if (error || !draft) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-red-200 bg-red-50 p-6 text-center text-sm text-red-700">
        {error || "המתכון לא נמצא"}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <h1 className="text-2xl font-extrabold text-ink">עריכת מתכון</h1>
      <RecipeEditor
        initialDraft={draft}
        submitLabel="שמירת שינויים"
        onSubmit={async (updated) => {
          await updateRecipe(params.id, updated);
          router.push(`/recipes/${params.id}`);
        }}
        onCancel={() => router.push(`/recipes/${params.id}`)}
      />
    </div>
  );
}
