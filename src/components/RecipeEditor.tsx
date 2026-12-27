"use client";

import { useState } from "react";
import {
  Clock,
  ImagePlus,
  Loader2,
  Plus,
  Save,
  Trash2,
  X,
} from "lucide-react";
import {
  AISLE_CATEGORIES,
  AisleCategory,
  RecipeDraft,
  SUGGESTED_TAGS,
  detectDurationMinutes,
  normalizeAisle,
} from "@/lib/types";
import { uploadRecipeImage } from "@/lib/store";

interface RecipeEditorProps {
  initialDraft: RecipeDraft;
  submitLabel: string;
  onSubmit: (draft: RecipeDraft) => Promise<void>;
  onCancel?: () => void;
}

export function RecipeEditor({
  initialDraft,
  submitLabel,
  onSubmit,
  onCancel,
}: RecipeEditorProps) {
  const [title, setTitle] = useState(initialDraft.title);
  const [description, setDescription] = useState(initialDraft.description || "");
  const [sourceUrl, setSourceUrl] = useState(initialDraft.source_url || "");
  const [imageUrl, setImageUrl] = useState(initialDraft.image_url || "");
  const [prepMinutes, setPrepMinutes] = useState(
    initialDraft.prep_minutes ? String(initialDraft.prep_minutes) : ""
  );
  const [cookMinutes, setCookMinutes] = useState(
    initialDraft.cook_minutes ? String(initialDraft.cook_minutes) : ""
  );
  const [servings, setServings] = useState(
    initialDraft.servings ? String(initialDraft.servings) : ""
  );
  const [tags, setTags] = useState<string[]>(initialDraft.tags || []);
  const [customTag, setCustomTag] = useState("");
  const [notes, setNotes] = useState(initialDraft.notes || "");

  const [ingredients, setIngredients] = useState<RecipeDraft["ingredients"]>(
    initialDraft.ingredients.length > 0
      ? initialDraft.ingredients
      : [{ raw_text: "", amount: "", unit: "", item: "", aisle_category: "ירקות ופירות" }]
  );

  const [steps, setSteps] = useState<RecipeDraft["steps"]>(
    initialDraft.steps.length > 0
      ? initialDraft.steps
      : [{ step_number: 1, instruction: "", duration_minutes: null }]
  );

  const [uploadingImage, setUploadingImage] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function toggleTag(tag: string) {
    setTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  }

  function addCustomTag() {
    const clean = customTag.trim();
    if (!clean) return;
    if (!tags.includes(clean)) setTags((prev) => [...prev, clean]);
    setCustomTag("");
  }

  function updateIngredient(
    idx: number,
    patch: Partial<RecipeDraft["ingredients"][number]>
  ) {
    setIngredients((prev) =>
      prev.map((ing, i) => (i === idx ? { ...ing, ...patch } : ing))
    );
  }

  function addIngredientRow() {
    setIngredients((prev) => [
      ...prev,
      { raw_text: "", amount: "", unit: "", item: "", aisle_category: "שונות" },
    ]);
  }

  function removeIngredientRow(idx: number) {
    setIngredients((prev) =>
      prev.length <= 1 ? prev : prev.filter((_, i) => i !== idx)
    );
  }

  function updateStep(
    idx: number,
    patch: Partial<RecipeDraft["steps"][number]>
  ) {
    setSteps((prev) =>
      prev.map((st, i) => {
        if (i !== idx) return st;
        const next = { ...st, ...patch };
        if (
          patch.instruction !== undefined &&
          (next.duration_minutes === null || next.duration_minutes === undefined)
        ) {
          next.duration_minutes = detectDurationMinutes(patch.instruction);
        }
        return next;
      })
    );
  }

  function addStepRow() {
    setSteps((prev) => [
      ...prev,
      { step_number: prev.length + 1, instruction: "", duration_minutes: null },
    ]);
  }

  function removeStepRow(idx: number) {
    setSteps((prev) =>
      prev.length <= 1
        ? prev
        : prev
            .filter((_, i) => i !== idx)
            .map((s, i) => ({ ...s, step_number: i + 1 }))
    );
  }

  async function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImage(true);
    setError(null);
    try {
      const url = await uploadRecipeImage(file);
      setImageUrl(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "שגיאה בהעלאת התמונה");
    } finally {
      setUploadingImage(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!title.trim()) {
      setError("יש להזין שם מתכון");
      return;
    }

    const cleanIngredients = ingredients
      .filter((ing) => ing.item.trim() || ing.raw_text.trim())
      .map((ing) => {
        const item = ing.item.trim() || ing.raw_text.trim();
        const amount = ing.amount?.trim() || "";
        const unit = ing.unit?.trim() || "";
        return {
          raw_text: [amount, unit, item].filter(Boolean).join(" "),
          amount,
          unit,
          item,
          aisle_category: normalizeAisle(ing.aisle_category),
        };
      });

    const cleanSteps = steps
      .filter((st) => st.instruction.trim())
      .map((st, idx) => ({
        step_number: idx + 1,
        instruction: st.instruction.trim(),
        duration_minutes: st.duration_minutes ?? null,
      }));

    if (cleanIngredients.length === 0) {
      setError("הוסיפי לפחות מרכיב אחד");
      return;
    }

    if (cleanSteps.length === 0) {
      setError("הוסיפי לפחות שלב הכנה אחד");
      return;
    }

    setSaving(true);
    try {
      await onSubmit({
        title: title.trim(),
        description: description.trim(),
        source_url: sourceUrl.trim(),
        image_url: imageUrl.trim(),
        prep_minutes: prepMinutes ? Number(prepMinutes) : null,
        cook_minutes: cookMinutes ? Number(cookMinutes) : null,
        servings: servings ? Number(servings) : null,
        tags,
        notes: notes.trim(),
        ingredients: cleanIngredients,
        steps: cleanSteps,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "שגיאה בשמירת המתכון");
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          {error}
        </div>
      )}

      {/* Basic Details */}
      <section className="space-y-4 rounded-2xl border border-border-warm bg-surface p-5 shadow-xs">
        <h2 className="text-base font-bold text-ink">פרטי המתכון</h2>

        <div>
          <label className="mb-1.5 block text-sm font-medium text-ink">
            שם המתכון *
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="לדוגמה: פסטה ברוטב עגבניות שרי ובזיליקום"
            className="w-full rounded-xl border border-border-warm bg-cream/60 px-3.5 py-2.5 text-sm outline-none transition focus:border-brand focus:bg-surface"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium text-ink">
            תיאור קצר
          </label>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="משפט קצר על המנה..."
            className="w-full resize-none rounded-xl border border-border-warm bg-cream/60 px-3.5 py-2.5 text-sm outline-none transition focus:border-brand focus:bg-surface"
          />
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-ink-muted">
              הכנה (דק׳)
            </label>
            <input
              type="number"
              min={0}
              value={prepMinutes}
              onChange={(e) => setPrepMinutes(e.target.value)}
              placeholder="15"
              className="w-full rounded-xl border border-border-warm bg-cream/60 px-3 py-2 text-sm outline-none focus:border-brand focus:bg-surface"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-ink-muted">
              בישול/אפייה (דק׳)
            </label>
            <input
              type="number"
              min={0}
              value={cookMinutes}
              onChange={(e) => setCookMinutes(e.target.value)}
              placeholder="30"
              className="w-full rounded-xl border border-border-warm bg-cream/60 px-3 py-2 text-sm outline-none focus:border-brand focus:bg-surface"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-ink-muted">
              מנות
            </label>
            <input
              type="number"
              min={1}
              value={servings}
              onChange={(e) => setServings(e.target.value)}
              placeholder="4"
              className="w-full rounded-xl border border-border-warm bg-cream/60 px-3 py-2 text-sm outline-none focus:border-brand focus:bg-surface"
            />
          </div>
        </div>

        {/* Image */}
        <div className="space-y-2">
          <label className="block text-sm font-medium text-ink">תמונה</label>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            {imageUrl ? (
              <div className="relative h-24 w-32 shrink-0 overflow-hidden rounded-xl border border-border-warm">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={imageUrl}
                  alt="תצוגה מקדימה"
                  className="h-full w-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => setImageUrl("")}
                  className="absolute end-1 top-1 rounded-full bg-ink/70 p-1 text-white"
                  aria-label="הסרת תמונה"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ) : null}

            <div className="flex flex-1 flex-col gap-2 sm:flex-row">
              <label className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-border-warm bg-cream/70 px-4 py-2.5 text-sm font-medium text-ink transition hover:border-brand hover:bg-brand-soft/40">
                {uploadingImage ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ImagePlus className="h-4 w-4 text-brand" />
                )}
                העלאת תמונה
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload}
                  className="hidden"
                />
              </label>

              <input
                type="url"
                dir="ltr"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="או הדביקי קישור לתמונה (https://...)"
                className="flex-1 rounded-xl border border-border-warm bg-cream/60 px-3 py-2 text-xs text-start outline-none focus:border-brand focus:bg-surface"
              />
            </div>
          </div>
        </div>

        {/* Source URL */}
        <div>
          <label className="mb-1 block text-xs font-medium text-ink-muted">
            קישור למקור (אופציונלי)
          </label>
          <input
            type="url"
            dir="ltr"
            value={sourceUrl}
            onChange={(e) => setSourceUrl(e.target.value)}
            placeholder="https://..."
            className="w-full rounded-xl border border-border-warm bg-cream/60 px-3 py-2 text-xs text-start outline-none focus:border-brand focus:bg-surface"
          />
        </div>
      </section>

      {/* Tags */}
      <section className="space-y-3 rounded-2xl border border-border-warm bg-surface p-5 shadow-xs">
        <h2 className="text-base font-bold text-ink">תגיות וקטגוריות</h2>
        <div className="flex flex-wrap gap-2">
          {Array.from(new Set([...SUGGESTED_TAGS, ...tags])).map((tag) => {
            const active = tags.includes(tag);
            return (
              <button
                key={tag}
                type="button"
                onClick={() => toggleTag(tag)}
                className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
                  active
                    ? "bg-brand text-white shadow-xs"
                    : "border border-border-warm bg-cream/60 text-ink-muted hover:border-brand/50 hover:text-ink"
                }`}
              >
                {tag}
              </button>
            );
          })}
        </div>

        <div className="flex gap-2 pt-1">
          <input
            type="text"
            value={customTag}
            onChange={(e) => setCustomTag(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addCustomTag();
              }
            }}
            placeholder="הוספת תגית מותאמת אישית..."
            className="flex-1 rounded-xl border border-border-warm bg-cream/60 px-3 py-2 text-sm outline-none focus:border-brand focus:bg-surface"
          />
          <button
            type="button"
            onClick={addCustomTag}
            className="rounded-xl bg-surface-soft px-4 py-2 text-sm font-semibold text-ink transition hover:bg-border-warm/70"
          >
            הוספה
          </button>
        </div>
      </section>

      {/* Ingredients */}
      <section className="space-y-3 rounded-2xl border border-border-warm bg-surface p-5 shadow-xs">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-ink">מרכיבים *</h2>
          <button
            type="button"
            onClick={addIngredientRow}
            className="inline-flex items-center gap-1 rounded-full bg-brand-soft px-3 py-1.5 text-xs font-semibold text-brand transition hover:bg-brand/15"
          >
            <Plus className="h-3.5 w-3.5" />
            שורה חדשה
          </button>
        </div>

        <div className="space-y-2.5">
          {ingredients.map((ing, idx) => (
            <div
              key={idx}
              className="grid grid-cols-12 items-center gap-2 rounded-xl border border-border-warm/80 bg-cream/40 p-2"
            >
              <input
                type="text"
                value={ing.amount || ""}
                onChange={(e) =>
                  updateIngredient(idx, { amount: e.target.value })
                }
                placeholder="כמות"
                className="col-span-3 sm:col-span-2 rounded-lg border border-border-warm bg-surface px-2.5 py-2 text-sm outline-none focus:border-brand"
              />
              <input
                type="text"
                value={ing.unit || ""}
                onChange={(e) =>
                  updateIngredient(idx, { unit: e.target.value })
                }
                placeholder="יחידה"
                className="col-span-3 sm:col-span-2 rounded-lg border border-border-warm bg-surface px-2.5 py-2 text-sm outline-none focus:border-brand"
              />
              <input
                type="text"
                value={ing.item}
                onChange={(e) =>
                  updateIngredient(idx, { item: e.target.value })
                }
                placeholder="שם המרכיב"
                className="col-span-6 sm:col-span-4 rounded-lg border border-border-warm bg-surface px-2.5 py-2 text-sm outline-none focus:border-brand"
              />
              <select
                value={ing.aisle_category}
                onChange={(e) =>
                  updateIngredient(idx, {
                    aisle_category: e.target.value as AisleCategory,
                  })
                }
                className="col-span-10 sm:col-span-3 rounded-lg border border-border-warm bg-surface px-2 py-2 text-xs text-ink-muted outline-none focus:border-brand"
              >
                {AISLE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => removeIngredientRow(idx)}
                className="col-span-2 sm:col-span-1 flex h-9 items-center justify-center rounded-lg text-ink-muted hover:bg-red-50 hover:text-red-600"
                aria-label="מחיקת מרכיב"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Steps */}
      <section className="space-y-3 rounded-2xl border border-border-warm bg-surface p-5 shadow-xs">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-ink">שלבי הכנה *</h2>
          <button
            type="button"
            onClick={addStepRow}
            className="inline-flex items-center gap-1 rounded-full bg-brand-soft px-3 py-1.5 text-xs font-semibold text-brand transition hover:bg-brand/15"
          >
            <Plus className="h-3.5 w-3.5" />
            שלב חדש
          </button>
        </div>

        <div className="space-y-3">
          {steps.map((step, idx) => (
            <div
              key={idx}
              className="rounded-xl border border-border-warm/80 bg-cream/40 p-3"
            >
              <div className="mb-2 flex items-center justify-between">
                <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-brand px-2 text-xs font-bold text-white">
                  {idx + 1}
                </span>
                <div className="flex items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 text-xs text-ink-muted">
                    <Clock className="h-3.5 w-3.5" />
                    <input
                      type="number"
                      min={1}
                      value={step.duration_minutes ?? ""}
                      onChange={(e) =>
                        updateStep(idx, {
                          duration_minutes: e.target.value
                            ? Number(e.target.value)
                            : null,
                        })
                      }
                      placeholder="דק׳"
                      className="w-16 rounded-lg border border-border-warm bg-surface px-2 py-1 text-xs outline-none focus:border-brand"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => removeStepRow(idx)}
                    className="rounded-lg p-1 text-ink-muted hover:bg-red-50 hover:text-red-600"
                    aria-label="מחיקת שלב"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
              <textarea
                rows={2}
                value={step.instruction}
                onChange={(e) =>
                  updateStep(idx, { instruction: e.target.value })
                }
                placeholder={`תארי את שלב ${idx + 1}...`}
                className="w-full resize-y rounded-lg border border-border-warm bg-surface px-3 py-2 text-sm outline-none focus:border-brand"
              />
            </div>
          ))}
        </div>
      </section>

      {/* Notes */}
      <section className="space-y-2 rounded-2xl border border-border-warm bg-surface p-5 shadow-xs">
        <label className="block text-base font-bold text-ink">הערות וטיפים</label>
        <textarea
          rows={3}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="שינויים שאהבת, רעיונות להגשה או זיכרון מהפעם האחרונה..."
          className="w-full resize-y rounded-xl border border-border-warm bg-cream/60 px-3.5 py-2.5 text-sm outline-none focus:border-brand focus:bg-surface"
        />
      </section>

      {/* Actions */}
      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="rounded-full border border-border-warm bg-surface px-6 py-3 text-sm font-semibold text-ink transition hover:bg-surface-soft"
          >
            ביטול
          </button>
        )}
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center justify-center gap-2 rounded-full bg-brand px-7 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-brand-hover disabled:opacity-60"
        >
          {saving ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          {submitLabel}
        </button>
      </div>
    </form>
  );
}
