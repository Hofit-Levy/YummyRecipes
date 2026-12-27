"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Check,
  Loader2,
  Plus,
  ShoppingBasket,
  Trash2,
} from "lucide-react";
import {
  addShoppingItems,
  clearCheckedShoppingItems,
  deleteShoppingItem,
  isLocalMode,
  listShoppingItems,
  toggleShoppingItem,
} from "@/lib/store";
import { createClient } from "@/lib/supabase/client";
import {
  AISLE_CATEGORIES,
  AisleCategory,
  ShoppingListItem,
} from "@/lib/types";

export default function ShoppingPage() {
  const [items, setItems] = useState<ShoppingListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [newItemText, setNewItemText] = useState("");
  const [newAmount, setNewAmount] = useState("");
  const [newAisle, setNewAisle] = useState<AisleCategory>("ירקות ופירות");
  const [adding, setAdding] = useState(false);

  async function refresh() {
    try {
      const data = await listShoppingItems();
      setItems(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "שגיאה בטעינת הרשימה");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refresh();

    if (!isLocalMode()) {
      const supabase = createClient();
      const channel = supabase
        .channel("shopping-list-sync")
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "shopping_list_items" },
          () => {
            refresh();
          }
        )
        .subscribe();

      return () => {
        supabase.removeChannel(channel);
      };
    }
  }, []);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!newItemText.trim()) return;
    setAdding(true);
    try {
      const updated = await addShoppingItems([
        {
          item: newItemText.trim(),
          amount: newAmount.trim() || null,
          aisle_category: newAisle,
        },
      ]);
      setItems(updated);
      setNewItemText("");
      setNewAmount("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "שגיאה בהוספה");
    } finally {
      setAdding(false);
    }
  }

  async function handleToggle(item: ShoppingListItem) {
    const next = !item.checked;
    setItems((prev) =>
      prev.map((i) => (i.id === item.id ? { ...i, checked: next } : i))
    );
    await toggleShoppingItem(item.id, next);
  }

  async function handleDelete(id: string) {
    setItems((prev) => prev.filter((i) => i.id !== id));
    await deleteShoppingItem(id);
  }

  async function handleClearChecked() {
    setItems((prev) => prev.filter((i) => !i.checked));
    await clearCheckedShoppingItems();
  }

  const unchecked = useMemo(() => items.filter((i) => !i.checked), [items]);
  const checked = useMemo(() => items.filter((i) => i.checked), [items]);

  const groupedByAisle = useMemo(() => {
    const map = new Map<AisleCategory, ShoppingListItem[]>();
    for (const cat of AISLE_CATEGORIES) {
      const group = unchecked.filter((i) => i.aisle_category === cat);
      if (group.length > 0) map.set(cat, group);
    }
    return Array.from(map.entries());
  }, [unchecked]);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <section className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-ink sm:text-3xl">
            רשימת קניות
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            {unchecked.length > 0
              ? `${unchecked.length} פריטים נותרו לקנייה`
              : "הרשימה ריקה — הכל כבר בבית!"}
          </p>
        </div>

        {checked.length > 0 && (
          <button
            type="button"
            onClick={handleClearChecked}
            className="inline-flex items-center gap-1.5 rounded-full border border-border-warm bg-surface px-3.5 py-2 text-xs font-semibold text-ink-muted transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
          >
            <Trash2 className="h-3.5 w-3.5" />
            ניקוי שסומנו ({checked.length})
          </button>
        )}
      </section>

      {/* Quick Add Form */}
      <form
        onSubmit={handleAdd}
        className="flex flex-col gap-2 rounded-2xl border border-border-warm bg-surface p-3 shadow-xs sm:flex-row"
      >
        <input
          type="text"
          value={newItemText}
          onChange={(e) => setNewItemText(e.target.value)}
          placeholder="הוסיפי מוצר... (למשל: חלב, מלפפונים)"
          className="flex-1 rounded-xl border border-border-warm bg-cream/60 px-3.5 py-2.5 text-sm outline-none focus:border-brand focus:bg-surface"
        />
        <div className="flex gap-2">
          <input
            type="text"
            value={newAmount}
            onChange={(e) => setNewAmount(e.target.value)}
            placeholder="כמות"
            className="w-24 rounded-xl border border-border-warm bg-cream/60 px-3 py-2.5 text-sm outline-none focus:border-brand focus:bg-surface"
          />
          <select
            value={newAisle}
            onChange={(e) => setNewAisle(e.target.value as AisleCategory)}
            className="flex-1 rounded-xl border border-border-warm bg-cream/60 px-2.5 py-2.5 text-xs font-medium text-ink-muted outline-none focus:border-brand sm:w-36"
          >
            {AISLE_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
          <button
            type="submit"
            disabled={adding || !newItemText.trim()}
            className="inline-flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-xl bg-brand text-white transition hover:bg-brand-hover disabled:opacity-50"
            aria-label="הוספה לרשימה"
          >
            <Plus className="h-5 w-5" />
          </button>
        </div>
      </form>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-7 w-7 animate-spin text-brand" />
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-border-warm bg-surface/60 px-6 py-16 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-olive-soft text-olive">
            <ShoppingBasket className="h-6 w-6" />
          </span>
          <p className="mt-3 text-base font-bold text-ink">אין פריטים ברשימה</p>
          <p className="mt-1 text-sm text-ink-muted">
            הוסיפי מוצרים למעלה או לחצי &quot;הוספה לרשימת קניות&quot; מתוך מתכון.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {groupedByAisle.map(([aisle, group]) => (
            <section
              key={aisle}
              className="overflow-hidden rounded-2xl border border-border-warm bg-surface shadow-xs"
            >
              <header className="flex items-center justify-between border-b border-border-warm/70 bg-surface-soft/60 px-4 py-2.5">
                <h2 className="text-xs font-extrabold text-ink">{aisle}</h2>
                <span className="text-[11px] font-medium text-ink-muted">
                  {group.length}
                </span>
              </header>
              <ul className="divide-y divide-border-warm/60">
                {group.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center justify-between gap-2 px-4 py-3 transition hover:bg-cream/50"
                  >
                    <button
                      type="button"
                      onClick={() => handleToggle(item)}
                      className="flex flex-1 items-center gap-3 text-start"
                    >
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-border-warm bg-surface" />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-ink">
                          {[item.amount, item.unit, item.item]
                            .filter(Boolean)
                            .join(" ")}
                        </p>
                        {item.recipe_title && (
                          <p className="truncate text-[11px] text-ink-muted">
                            מתוך: {item.recipe_title}
                          </p>
                        )}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(item.id)}
                      className="rounded-lg p-1.5 text-ink-muted/70 hover:bg-red-50 hover:text-red-600"
                      aria-label="מחיקה"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}

          {/* Checked Items */}
          {checked.length > 0 && (
            <section className="overflow-hidden rounded-2xl border border-border-warm/70 bg-surface/70">
              <header className="border-b border-border-warm/60 px-4 py-2.5 text-xs font-bold text-ink-muted">
                כבר בעגלה ({checked.length})
              </header>
              <ul className="divide-y divide-border-warm/50">
                {checked.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center justify-between gap-2 px-4 py-2.5"
                  >
                    <button
                      type="button"
                      onClick={() => handleToggle(item)}
                      className="flex flex-1 items-center gap-3 text-start"
                    >
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-olive bg-olive text-white">
                        <Check className="h-3.5 w-3.5" />
                      </span>
                      <span className="text-sm text-ink-muted line-through">
                        {[item.amount, item.unit, item.item]
                          .filter(Boolean)
                          .join(" ")}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(item.id)}
                      className="rounded-lg p-1.5 text-ink-muted/60 hover:text-red-600"
                      aria-label="מחיקה"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
