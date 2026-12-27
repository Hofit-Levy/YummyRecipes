import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { fetchAndParseRecipeUrl } from "@/lib/recipe-url";
import { extractRecipeFromText, isGeminiConfigured } from "@/lib/gemini";

const bodySchema = z.object({
  url: z.string().url("הקישור שהוזן לא תקין"),
});

export async function POST(req: NextRequest) {
  try {
    const json = await req.json();
    const { url } = bodySchema.parse(json);

    const parsed = await fetchAndParseRecipeUrl(url);

    // If Gemini is configured, always normalize/categorize aisles & auto-translate non-Hebrew recipes
    if (isGeminiConfigured()) {
      const enriched = await extractRecipeFromText(parsed.rawSummary, {
        source_url: url,
        image_url: parsed.image_url,
      });
      return NextResponse.json({
        recipe: enriched,
        usedAi: true,
        translated: parsed.needsTranslationOrAi,
      });
    }

    // Without Gemini: return structured JSON-LD if we found it
    if (parsed.draft.title && parsed.draft.ingredients.length > 0) {
      return NextResponse.json({
        recipe: parsed.draft,
        usedAi: false,
        warning: parsed.needsTranslationOrAi
          ? "המתכון יובא בשפת המקור. הוסיפי GEMINI_API_KEY כדי לקבל תרגום אוטומטי לעברית וסיווג מרכיבים."
          : "המתכון יובא מהקישור. הוסיפי GEMINI_API_KEY כדי לסווג אוטומטית את המרכיבים לפי מחלקות בסופר.",
      });
    }

    return NextResponse.json(
      {
        error:
          "לא נמצא מתכון מובנה בקישור הזה. הוסיפי מפתח GEMINI_API_KEY ב-.env.local כדי לחלץ מתכונים מכל עמוד או נסי להעלות צילום מסך.",
      },
      { status: 422 }
    );
  } catch (err) {
    const message =
      err instanceof z.ZodError
        ? err.errors[0]?.message || "קישור לא תקין"
        : err instanceof Error
        ? err.message
        : "שגיאה בייבוא מהקישור";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
