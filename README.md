# YummyRecipes — ספר המתכונים שלי

A personal, Hebrew-only (RTL) recipe management PWA built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **Supabase**, and **Gemini API**.

Works seamlessly on phone, desktop, and outside the home — and can be installed directly to your iPhone/Android home screen.

## Features
- **Hebrew RTL UI** with mobile bottom navigation and desktop header
- **Search & filter** by title, ingredient, tags/categories, and total prep/cook time
- **Smart recipe import** (review & edit before saving):
  - **From URL** — parses `JSON-LD` recipe data with **Gemini** normalization & auto-translation of English recipes to Hebrew
  - **From screenshot / photo** — Gemini Vision OCR extracts & translates recipes from social media screenshots, cookbooks, WhatsApp, or handwritten notes
  - **Manual entry** — clean dynamic editor with supermarket aisle categorization
- **Cooking mode** — distraction-free step-by-step full-screen view, **Screen Wake Lock**, ingredients slide-over drawer, and built-in countdown timers with chime
- **Shopping list** — grouped by supermarket aisle, check-off, quick add, and real-time sync across devices (with Supabase)
- **Private single-user auth** — optional `ALLOWED_EMAIL` lock so only your email can sign in/register
- **Installable PWA** — web app manifest, app icon, and service worker

---

## Quick Start (Local Demo Mode)

```bash
npm install
cp .env.local.example .env.local
npm run dev
```

Without Supabase keys configured, the app runs in **local preview mode** using an empty `localStorage` store so only recipes you add appear.

---

## Connecting Supabase (Cloud Sync & Private Login)

1. Create a free project at [supabase.com](https://supabase.com).
2. Apply the versioned migration in [`supabase/migrations/`](supabase/migrations/20261227214500_init_recipes.sql) using either:
   - **Supabase GitHub integration** (auto-deploys migrations from `supabase/migrations/` when pushed to `main`), or
   - **Supabase CLI**:
     ```bash
     npx supabase login
     npx supabase link --project-ref YOUR_PROJECT_REF
     npx supabase db push
     ```
   - Creates `recipes`, `recipe_ingredients`, `recipe_steps`, and `shopping_list_items` with strict `user_id` Row Level Security
   - Creates the `recipe-images` storage bucket
   - Enables Realtime on `shopping_list_items`
3. Copy your **Project URL** and **Anon Key** from **Project Settings → API** into `.env.local`:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_ANON_KEY
   ALLOWED_EMAIL=your-email@example.com
   ```
4. Restart `npm run dev` and visit `/login` to create your private account.

---

## Enabling Gemini AI (Screenshot Import & English → Hebrew Translation)

1. Get a free API key from [Google AI Studio](https://aistudio.google.com/apikey).
2. Add it to `.env.local`:
   ```env
   GEMINI_API_KEY=your_gemini_key
   ```

---

## Deploying to Vercel (Access Anywhere)

1. Push this repository to GitHub.
2. Import the repo into [Vercel](https://vercel.com) (free tier).
3. Add the same environment variables (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `ALLOWED_EMAIL`, `GEMINI_API_KEY`) in **Vercel → Settings → Environment Variables**.
4. Deploy!

### Installing on Your Phone
- **iPhone (Safari):** Open the deployed URL → Share button → **Add to Home Screen**
- **Android (Chrome):** Open the deployed URL → Menu (⋮) → **Install app / Add to Home Screen**
