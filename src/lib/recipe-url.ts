import { RecipeDraft, detectDurationMinutes } from "./types";

function isPrivateOrBlockedHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (
    lower === "localhost" ||
    lower === "127.0.0.1" ||
    lower === "0.0.0.0" ||
    lower === "::1" ||
    lower.endsWith(".local") ||
    lower.endsWith(".internal")
  ) {
    return true;
  }

  // Block private IPv4 ranges & metadata endpoint
  const ipv4Match = lower.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const [, a, b] = ipv4Match.map(Number);
    if (a === 10) return true;
    if (a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
  }

  return false;
}

export function validateRecipeUrl(rawUrl: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error("הקישור שהוזן לא תקין");
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("ניתן לייבא רק קישורי http או https");
  }

  if (isPrivateOrBlockedHost(parsed.hostname)) {
    throw new Error("לא ניתן לגשת לכתובת פנימית או מקומית");
  }

  return parsed;
}

function parseIsoDurationToMinutes(iso?: string | null): number | null {
  if (!iso || typeof iso !== "string") return null;
  const match = iso.match(/P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?/i);
  if (!match) return null;
  const days = Number(match[1] ?? 0);
  const hours = Number(match[2] ?? 0);
  const mins = Number(match[3] ?? 0);
  const total = days * 24 * 60 + hours * 60 + mins;
  return total > 0 ? total : null;
}

function extractImageUrl(imageField: unknown): string | undefined {
  if (!imageField) return undefined;
  if (typeof imageField === "string") return imageField;
  if (Array.isArray(imageField)) {
    for (const item of imageField) {
      const found = extractImageUrl(item);
      if (found) return found;
    }
  }
  if (typeof imageField === "object" && imageField !== null) {
    const url = (imageField as Record<string, unknown>).url;
    if (typeof url === "string") return url;
  }
  return undefined;
}

function findRecipeJsonLd(node: unknown): Record<string, unknown> | null {
  if (!node) return null;
  if (Array.isArray(node)) {
    for (const item of node) {
      const found = findRecipeJsonLd(item);
      if (found) return found;
    }
    return null;
  }
  if (typeof node === "object") {
    const obj = node as Record<string, unknown>;
    const type = obj["@type"];
    if (
      type === "Recipe" ||
      (Array.isArray(type) && type.includes("Recipe"))
    ) {
      return obj;
    }
    if (obj["@graph"]) {
      return findRecipeJsonLd(obj["@graph"]);
    }
  }
  return null;
}

function extractInstructions(field: unknown): string[] {
  if (!field) return [];
  if (typeof field === "string") {
    return field
      .split(/\n+/)
      .map((s) => s.trim())
      .filter(Boolean);
  }
  if (Array.isArray(field)) {
    const results: string[] = [];
    for (const entry of field) {
      if (typeof entry === "string") {
        if (entry.trim()) results.push(entry.trim());
      } else if (typeof entry === "object" && entry !== null) {
        const obj = entry as Record<string, unknown>;
        if (obj.itemListElement) {
          results.push(...extractInstructions(obj.itemListElement));
        } else if (typeof obj.text === "string" && obj.text.trim()) {
          results.push(obj.text.trim());
        }
      }
    }
    return results;
  }
  return [];
}

function decodeBasicEntities(input: string): string {
  return input
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">");
}

export function stripHtmlToText(html: string): string {
  return decodeBasicEntities(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
      .replace(/<\/?(p|div|li|br|h1|h2|h3|h4|tr)[^>]*>/gi, "\n")
      .replace(/<[^>]+>/g, " ")
      .replace(/[ \t]+/g, " ")
      .replace(/\n\s*\n+/g, "\n")
      .trim()
  );
}

export interface ParsedWebRecipe {
  draft: RecipeDraft;
  image_url?: string;
  needsTranslationOrAi: boolean;
  rawSummary: string;
}

export async function fetchAndParseRecipeUrl(
  rawUrl: string
): Promise<ParsedWebRecipe> {
  const safeUrl = validateRecipeUrl(rawUrl);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);

  let html = "";
  try {
    const res = await fetch(safeUrl.toString(), {
      signal: controller.signal,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (compatible; YummyRecipesBot/1.0; +https://example.com)",
        Accept: "text/html,application/xhtml+xml",
        "Accept-Language": "he-IL,he;q=0.9,en-US;q=0.8,en;q=0.7",
      },
      redirect: "follow",
    });

    if (!res.ok) {
      throw new Error(
        `לא הצלחנו לפתוח את הקישור (סטטוס ${res.status}). אם זה אתר שחסם גישה או רשת חברתית, נסי להעלות צילום מסך!`
      );
    }

    const contentType = res.headers.get("content-type") || "";
    if (!contentType.includes("text/html") && !contentType.includes("xml")) {
      throw new Error("הקישור לא מצביע על עמוד אינטרנט עם מתכון");
    }

    html = (await res.text()).slice(0, 1_500_000);
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      throw new Error("הקישור לקח יותר מדי זמן לטעון. אפשר לנסות שוב או להעלות צילום מסך.");
    }
    throw err;
  } finally {
    clearTimeout(timeout);
  }

  // Extract og:image fallback
  const ogMatch =
    html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i) ||
    html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i);
  const ogImage = ogMatch?.[1] ? decodeBasicEntities(ogMatch[1]) : undefined;

  // Try structured JSON-LD Recipe first
  const ldRegex = /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let recipeLd: Record<string, unknown> | null = null;
  let match: RegExpExecArray | null;
  while ((match = ldRegex.exec(html)) !== null) {
    try {
      const json = JSON.parse(match[1].trim());
      const found = findRecipeJsonLd(json);
      if (found) {
        recipeLd = found;
        break;
      }
    } catch {
      // Ignore malformed JSON-LD blocks
    }
  }

  if (recipeLd) {
    const title = decodeBasicEntities(String(recipeLd.name ?? "")).trim();
    const description = decodeBasicEntities(
      String(recipeLd.description ?? "")
    ).trim();
    const rawIngredients = Array.isArray(recipeLd.recipeIngredient)
      ? recipeLd.recipeIngredient.map((x) => decodeBasicEntities(String(x)).trim()).filter(Boolean)
      : [];
    const rawSteps = extractInstructions(recipeLd.recipeInstructions).map(
      decodeBasicEntities
    );
    const prep = parseIsoDurationToMinutes(recipeLd.prepTime as string | undefined);
    const cook = parseIsoDurationToMinutes(recipeLd.cookTime as string | undefined);
    const yieldRaw = Array.isArray(recipeLd.recipeYield)
      ? String(recipeLd.recipeYield[0] ?? "")
      : String(recipeLd.recipeYield ?? "");
    const servingsMatch = yieldRaw.match(/(\d+)/);
    const servings = servingsMatch ? Number(servingsMatch[1]) : null;
    const imageUrl = extractImageUrl(recipeLd.image) || ogImage;

    const combinedText = [title, description, ...rawIngredients, ...rawSteps].join(" ");
    const hasHebrew = /[\u0590-\u05FF]/.test(title + " " + rawIngredients.join(" "));

    return {
      draft: {
        title: title || "מתכון מיובא",
        description,
        source_url: safeUrl.toString(),
        image_url: imageUrl,
        prep_minutes: prep,
        cook_minutes: cook,
        servings,
        tags: [],
        notes: "",
        ingredients: rawIngredients.map((line) => ({
          raw_text: line,
          amount: "",
          unit: "",
          item: line,
          aisle_category: "שונות",
        })),
        steps: rawSteps.map((step, idx) => ({
          step_number: idx + 1,
          instruction: step,
          duration_minutes: detectDurationMinutes(step),
        })),
      },
      image_url: imageUrl,
      needsTranslationOrAi: !hasHebrew,
      rawSummary: `כותרת: ${title}\nתיאור: ${description}\nזמן הכנה (דקות): ${prep ?? ""}\nזמן בישול (דקות): ${cook ?? ""}\nמנות: ${servings ?? ""}\n\nמרכיבים:\n${rawIngredients.join("\n")}\n\nהוראות הכנה:\n${rawSteps.join("\n")}\n\n${combinedText.length < 40 ? stripHtmlToText(html).slice(0, 12000) : ""}`,
    };
  }

  // Fallback to cleaned page text for Gemini extraction
  const pageText = stripHtmlToText(html).slice(0, 20000);
  return {
    draft: {
      title: "",
      source_url: safeUrl.toString(),
      image_url: ogImage,
      tags: [],
      ingredients: [],
      steps: [],
    },
    image_url: ogImage,
    needsTranslationOrAi: true,
    rawSummary: pageText,
  };
}
