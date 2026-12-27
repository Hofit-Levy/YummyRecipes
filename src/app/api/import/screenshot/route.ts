import { NextRequest, NextResponse } from "next/server";
import { extractRecipeFromImage, isGeminiConfigured } from "@/lib/gemini";

const MAX_BYTES = 8 * 1024 * 1024; // 8 MB
const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
]);

export async function POST(req: NextRequest) {
  try {
    if (!isGeminiConfigured()) {
      return NextResponse.json(
        {
          error:
            "כדי לחלץ מתכון מצילום מסך או תמונה, יש להגדיר GEMINI_API_KEY בקובץ .env.local (אפשר לקבל מפתח בחינם ב-Google AI Studio).",
        },
        { status: 503 }
      );
    }

    const formData = await req.formData();
    const file = formData.get("image");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "לא נבחרה תמונה" }, { status: 400 });
    }

    if (!ALLOWED_TYPES.has(file.type)) {
      return NextResponse.json(
        { error: "פורמט לא נתמך. מותר להעלות JPG, PNG, WebP או HEIC." },
        { status: 400 }
      );
    }

    if (file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: "התמונה גדולה מדי (עד 8MB)." },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const base64 = Buffer.from(arrayBuffer).toString("base64");
    const recipe = await extractRecipeFromImage(base64, file.type);

    return NextResponse.json({ recipe, usedAi: true });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "שגיאה בקריאת צילום המסך";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
