import { z } from "zod";
import {
  AISLE_CATEGORIES,
  RecipeDraft,
  detectDurationMinutes,
  normalizeAisle,
} from "./types";

const extractedRecipeSchema = z.object({
  title: z.string().min(1),
  description: z.string().optional().default(""),
  prep_minutes: z.number().int().positive().nullable().optional(),
  cook_minutes: z.number().int().positive().nullable().optional(),
  servings: z.number().int().positive().nullable().optional(),
  tags: z.array(z.string()).optional().default([]),
  notes: z.string().optional().default(""),
  ingredients: z
    .array(
      z.object({
        raw_text: z.string().optional().default(""),
        amount: z.string().optional().default(""),
        unit: z.string().optional().default(""),
        item: z.string().min(1),
        aisle_category: z.string().optional().default("שונות"),
      })
    )
    .default([]),
  steps: z
    .array(
      z.object({
        step_number: z.number().int().positive().optional(),
        instruction: z.string().min(1),
        duration_minutes: z.number().int().positive().nullable().optional(),
      })
    )
    .default([]),
});

const SYSTEM_INSTRUCTIONS = `אתה עוזר חכם לניהול מתכונים בעברית.
חלץ את המתכון במלואו ודייק בכל המרכיבים, הכמויות והשלבים.
חובה:
1. אם המתכון בשפה זרה (למשל אנגלית), תרגם אותו במלואו לעברית טבעית וברורה (כולל שם המתכון, תיאור, מרכיבים, שלבים והערות).
2. אל תמציא מרכיבים או שלבים שלא מופיעים במקור.
3. סווג כל מרכיב לאחת מהקטגוריות הבאות בדיוק (aisle_category): ${AISLE_CATEGORIES.join(" | ")}.
4. אם שלב כולל זמן בישול/אפייה/מנוחה מפורש, מלא duration_minutes כמספר שלם של דקות (אחרת null).
5. הוסף 2–4 תגיות כלליות רלוונטיות בעברית (למשל: ארוחת ערב, מהיר, פסטות, סלטים, אפייה, קינוחים, בריא, אירוח) — ללא תיוג כשרות.
6. החזר JSON תקין בלבד לפי המבנה המבוקש.`;

const RESPONSE_SCHEMA = {
  type: "OBJECT",
  required: ["title", "ingredients", "steps", "tags"],
  properties: {
    title: { type: "STRING" },
    description: { type: "STRING" },
    prep_minutes: { type: "INTEGER", nullable: true },
    cook_minutes: { type: "INTEGER", nullable: true },
    servings: { type: "INTEGER", nullable: true },
    tags: { type: "ARRAY", items: { type: "STRING" } },
    notes: { type: "STRING" },
    ingredients: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        required: ["item", "aisle_category"],
        properties: {
          raw_text: { type: "STRING" },
          amount: { type: "STRING" },
          unit: { type: "STRING" },
          item: { type: "STRING" },
          aisle_category: {
            type: "STRING",
            enum: [...AISLE_CATEGORIES],
          },
        },
      },
    },
    steps: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        required: ["instruction"],
        properties: {
          step_number: { type: "INTEGER" },
          instruction: { type: "STRING" },
          duration_minutes: { type: "INTEGER", nullable: true },
        },
      },
    },
  },
};

export function isGeminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY?.trim());
}

async function callGemini(
  parts: Array<Record<string, unknown>>
): Promise<RecipeDraft> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(
      "מפתח GEMINI_API_KEY לא מוגדר עדיין. הוסיפי אותו לקובץ .env.local כדי להפעיל ייבוא חכם ותרגום אוטומטי."
    );
  }

  const model = process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash";
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      systemInstruction: {
        parts: [{ text: SYSTEM_INSTRUCTIONS }],
      },
      contents: [{ role: "user", parts }],
      generationConfig: {
        temperature: 0.2,
        responseMimeType: "application/json",
        responseSchema: RESPONSE_SCHEMA,
      },
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(
      `שגיאה בקריאה ל-Gemini (${res.status}): ${errText.slice(0, 200)}`
    );
  }

  const data = (await res.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
    }>;
  };

  const rawJson = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawJson) {
    throw new Error("לא התקבלה תשובה תקינה מ-Gemini");
  }

  let parsedUnknown: unknown;
  try {
    parsedUnknown = JSON.parse(rawJson);
  } catch {
    throw new Error("לא הצלחנו לפענח את תוצאת המתכון כ-JSON");
  }

  const parsed = extractedRecipeSchema.parse(parsedUnknown);

  return {
    title: parsed.title.trim(),
    description: parsed.description.trim(),
    prep_minutes: parsed.prep_minutes ?? null,
    cook_minutes: parsed.cook_minutes ?? null,
    servings: parsed.servings ?? null,
    tags: parsed.tags.map((t) => t.trim()).filter(Boolean),
    notes: parsed.notes.trim(),
    ingredients: parsed.ingredients.map((ing) => ({
      raw_text:
        ing.raw_text.trim() ||
        [ing.amount, ing.unit, ing.item].filter(Boolean).join(" "),
      amount: ing.amount.trim(),
      unit: ing.unit.trim(),
      item: ing.item.trim(),
      aisle_category: normalizeAisle(ing.aisle_category),
    })),
    steps: parsed.steps.map((st, idx) => ({
      step_number: idx + 1,
      instruction: st.instruction.trim(),
      duration_minutes:
        st.duration_minutes ?? detectDurationMinutes(st.instruction),
    })),
  };
}

export async function extractRecipeFromText(
  text: string,
  meta?: { source_url?: string; image_url?: string }
): Promise<RecipeDraft> {
  const draft = await callGemini([
    {
      text: `חלץ ותרגם לעברית (אם צריך) את המתכון מתוך התוכן הבא:\n\n${text.slice(
        0,
        24000
      )}`,
    },
  ]);

  return {
    ...draft,
    source_url: meta?.source_url,
    image_url: meta?.image_url,
  };
}

export async function extractRecipeFromImage(
  base64Data: string,
  mimeType: string
): Promise<RecipeDraft> {
  return callGemini([
    {
      text: "חלץ את המתכון המלא מתוך התמונה/צילום המסך. אם הוא באנגלית או שפה זרה, תרגם אותו במלואו לעברית טבעית.",
    },
    {
      inlineData: {
        mimeType,
        data: base64Data,
      },
    },
  ]);
}
