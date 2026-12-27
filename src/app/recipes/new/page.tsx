"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Camera,
  CheckCircle2,
  Link2,
  Loader2,
  PenLine,
  Sparkles,
  Upload,
} from "lucide-react";
import { RecipeDraft } from "@/lib/types";
import { createRecipe } from "@/lib/store";
import { RecipeEditor } from "@/components/RecipeEditor";

type TabMode = "url" | "screenshot" | "manual";

const EMPTY_DRAFT: RecipeDraft = {
  title: "",
  description: "",
  source_url: "",
  image_url: "",
  prep_minutes: null,
  cook_minutes: null,
  servings: null,
  tags: [],
  notes: "",
  ingredients: [],
  steps: [],
};

function NewRecipeContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialMode = (searchParams.get("mode") as TabMode) || "url";

  const [tab, setTab] = useState<TabMode>(
    ["url", "screenshot", "manual"].includes(initialMode) ? initialMode : "url"
  );
  const [urlInput, setUrlInput] = useState("");
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [importNotice, setImportNotice] = useState<string | null>(null);
  const [draft, setDraft] = useState<RecipeDraft | null>(
    initialMode === "manual" ? EMPTY_DRAFT : null
  );
  const [previewSrc, setPreviewSrc] = useState<string | null>(null);

  useEffect(() => {
    const mode = searchParams.get("mode") as TabMode | null;
    if (mode && ["url", "screenshot", "manual"].includes(mode)) {
      setTab(mode);
      if (mode === "manual" && !draft) setDraft(EMPTY_DRAFT);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  async function handleImportUrl(e: React.FormEvent) {
    e.preventDefault();
    if (!urlInput.trim()) return;
    setImporting(true);
    setImportError(null);
    setImportNotice(null);

    try {
      const res = await fetch("/api/import/url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: urlInput.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "שגיאה בייבוא מהקישור");
      }
      setDraft(data.recipe);
      if (data.translated) {
        setImportNotice("המתכון חולץ ותורגם לעברית! עברי על הפרטים ושמרי.");
      } else if (data.warning) {
        setImportNotice(data.warning);
      } else {
        setImportNotice("המתכון חולץ בהצלחה! עברי על הפרטים לפני השמירה.");
      }
    } catch (err) {
      setImportError(
        err instanceof Error ? err.message : "שגיאה בייבוא מהקישור"
      );
    } finally {
      setImporting(false);
    }
  }

  async function handleScreenshotFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError(null);
    setImportNotice(null);
    setPreviewSrc(URL.createObjectURL(file));
    setImporting(true);

    try {
      const formData = new FormData();
      formData.append("image", file);
      const res = await fetch("/api/import/screenshot", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "שגיאה בקריאת צילום המסך");
      }
      setDraft(data.recipe);
      setImportNotice(
        "המתכון חולץ מהתמונה (ותורגם לעברית אם היה בשפה אחרת). עברי על הפרטים ושמרי!"
      );
    } catch (err) {
      setImportError(
        err instanceof Error ? err.message : "שגיאה בקריאת צילום המסך"
      );
    } finally {
      setImporting(false);
    }
  }

  async function handleSave(finalDraft: RecipeDraft) {
    const saved = await createRecipe(finalDraft);
    router.push(`/recipes/${saved.id}`);
  }

  const tabs: Array<{ id: TabMode; label: string; icon: typeof Link2 }> = [
    { id: "url", label: "מקישור", icon: Link2 },
    { id: "screenshot", label: "מצילום מסך", icon: Camera },
    { id: "manual", label: "הזנה ידנית", icon: PenLine },
  ];

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-ink sm:text-3xl">
          הוספת מתכון חדש
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          ייבאי קישור (כולל תרגום אוטומטי מאנגלית לעברית), העלי צילום מסך, או כתבי ידנית.
        </p>
      </div>

      {/* Mode Tabs */}
      {!draft && (
        <div className="grid grid-cols-3 gap-2 rounded-2xl border border-border-warm bg-surface p-1.5 shadow-xs">
          {tabs.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTab(item.id);
                  setImportError(null);
                  setImportNotice(null);
                  if (item.id === "manual") setDraft(EMPTY_DRAFT);
                }}
                className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-bold transition sm:text-sm ${
                  active
                    ? "bg-brand text-white shadow-xs"
                    : "text-ink-muted hover:bg-surface-soft hover:text-ink"
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </button>
            );
          })}
        </div>
      )}

      {/* URL Import Panel */}
      {!draft && tab === "url" && (
        <form
          onSubmit={handleImportUrl}
          className="space-y-4 rounded-2xl border border-border-warm bg-surface p-6 shadow-xs"
        >
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand">
              <Sparkles className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-base font-bold text-ink">
                הדביקי קישור למתכון
              </h2>
              <p className="text-xs text-ink-muted">
                נחלץ את המרכיבים, השלבים, זמני ההכנה והתמונה. מתכונים באנגלית
                מתורגמים אוטומטית לעברית בעזרת Gemini.
              </p>
            </div>
          </div>

          <input
            type="url"
            dir="ltr"
            required
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder="https://example.com/recipe..."
            className="w-full rounded-xl border border-border-warm bg-cream/60 px-4 py-3 text-sm text-start outline-none transition focus:border-brand focus:bg-surface"
          />

          {importError && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {importError}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                setTab("manual");
                setDraft(EMPTY_DRAFT);
              }}
              className="text-xs font-medium text-ink-muted underline-offset-4 hover:text-ink hover:underline"
            >
              או מעבר להזנה ידנית
            </button>
            <button
              type="submit"
              disabled={importing}
              className="inline-flex items-center gap-2 rounded-full bg-brand px-6 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-brand-hover disabled:opacity-60"
            >
              {importing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  מחלץ מתכון...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  ייבוא מתכון
                </>
              )}
            </button>
          </div>
        </form>
      )}

      {/* Screenshot Import Panel */}
      {!draft && tab === "screenshot" && (
        <div className="space-y-4 rounded-2xl border border-border-warm bg-surface p-6 shadow-xs">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand">
              <Camera className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-base font-bold text-ink">
                העלאת צילום מסך או תמונת מתכון
              </h2>
              <p className="text-xs text-ink-muted">
                מעולה לאינסטגרם, טיקטוק, ספרי בישול, הודעות וואטסאפ או פתקים
                בכתב יד.
              </p>
            </div>
          </div>

          <label className="flex cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-border-warm bg-cream/60 px-6 py-10 text-center transition hover:border-brand hover:bg-brand-soft/30">
            {importing ? (
              <>
                <Loader2 className="h-8 w-8 animate-spin text-brand" />
                <span className="text-sm font-semibold text-ink">
                  קורא את המתכון מהתמונה...
                </span>
              </>
            ) : (
              <>
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-surface text-brand shadow-xs">
                  <Upload className="h-6 w-6" />
                </span>
                <div>
                  <p className="text-sm font-bold text-ink">
                    לחצי לבחירת תמונה או צילום
                  </p>
                  <p className="mt-0.5 text-xs text-ink-muted">
                    JPG, PNG, WebP או HEIC (עד 8MB)
                  </p>
                </div>
              </>
            )}
            <input
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleScreenshotFile}
              disabled={importing}
              className="hidden"
            />
          </label>

          {previewSrc && !draft && (
            <div className="overflow-hidden rounded-xl border border-border-warm">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewSrc}
                alt="צילום מסך שנבחר"
                className="max-h-64 w-full object-contain bg-surface-soft"
              />
            </div>
          )}

          {importError && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {importError}
            </div>
          )}
        </div>
      )}

      {/* Review / Manual Editor */}
      {draft && (
        <div className="space-y-4">
          {importNotice && (
            <div className="flex items-start gap-2.5 rounded-2xl border border-olive/30 bg-olive-soft px-4 py-3 text-sm font-medium text-ink">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-olive" />
              <span>{importNotice}</span>
            </div>
          )}

          <RecipeEditor
            initialDraft={draft}
            submitLabel="שמירת המתכון"
            onSubmit={handleSave}
            onCancel={() => {
              if (tab === "manual") {
                router.push("/");
              } else {
                setDraft(null);
                setImportNotice(null);
              }
            }}
          />
        </div>
      )}
    </div>
  );
}

export default function NewRecipePage() {
  return (
    <Suspense
      fallback={
        <div className="flex justify-center py-20">
          <Loader2 className="h-6 w-6 animate-spin text-brand" />
        </div>
      }
    >
      <NewRecipeContent />
    </Suspense>
  );
}
