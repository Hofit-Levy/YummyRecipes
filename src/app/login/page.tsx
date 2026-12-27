"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ChefHat, Loader2 } from "lucide-react";
import { isLocalMode } from "@/lib/store";
import { createClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  if (isLocalMode()) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-cream px-4">
        <div className="w-full max-w-md rounded-3xl border border-border-warm bg-surface p-8 text-center shadow-sm">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-brand text-white">
            <ChefHat className="h-6 w-6" />
          </span>
          <h1 className="mt-4 text-xl font-extrabold text-ink">
            מצב תצוגה מקומי פעיל
          </h1>
          <p className="mt-2 text-sm text-ink-muted">
            עדיין לא הוגדרו מפתחות Supabase ב-
            <code dir="ltr" className="rounded bg-surface-soft px-1.5 py-0.5 text-xs">
              .env.local
            </code>
            , ולכן אין צורך בהתחברות כרגע.
          </p>
          <Link
            href="/"
            className="mt-6 inline-flex rounded-full bg-brand px-6 py-2.5 text-sm font-bold text-white"
          >
            כניסה למתכונים
          </Link>
        </div>
      </div>
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setLoading(true);

    try {
      const checkRes = await fetch("/api/auth/check-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const checkData = (await checkRes.json()) as { allowed?: boolean };
      if (!checkData.allowed) {
        setError("כתובת האימייל הזו אינה מורשית לגשת לספר המתכונים הזה.");
        return;
      }

      const supabase = createClient();

      if (mode === "login") {
        const { error: authErr } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (authErr) throw authErr;
        router.push("/");
        router.refresh();
      } else {
        const { error: signUpErr } = await supabase.auth.signUp({
          email,
          password,
        });
        if (signUpErr) throw signUpErr;
        setMessage("נשלח מייל אימות לתיבה שלך. אשרי אותו והתחברי.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "שגיאה בהתחברות");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-dvh items-center justify-center bg-cream px-4">
      <div className="w-full max-w-md space-y-6 rounded-3xl border border-border-warm bg-surface p-8 shadow-sm">
        <div className="text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-brand text-white shadow-sm">
            <ChefHat className="h-6 w-6" />
          </span>
          <h1 className="mt-4 text-2xl font-extrabold text-ink">
            המתכונים שלי
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            {mode === "login"
              ? "כניסה פרטית לספר המתכונים"
              : "יצירת חשבון פרטי חדש"}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-ink">
              אימייל
            </label>
            <input
              type="email"
              dir="ltr"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              className="w-full rounded-xl border border-border-warm bg-cream/60 px-3.5 py-2.5 text-sm text-start outline-none focus:border-brand focus:bg-surface"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-ink">
              סיסמה
            </label>
            <input
              type="password"
              dir="ltr"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-xl border border-border-warm bg-cream/60 px-3.5 py-2.5 text-sm text-start outline-none focus:border-brand focus:bg-surface"
            />
          </div>

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
              {error}
            </div>
          )}

          {message && (
            <div className="rounded-xl border border-olive/30 bg-olive-soft px-3.5 py-2.5 text-xs font-medium text-ink">
              {message}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-brand py-3 text-sm font-bold text-white shadow-sm transition hover:bg-brand-hover disabled:opacity-60"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            {mode === "login" ? "התחברות" : "הרשמה"}
          </button>
        </form>

        <div className="text-center">
          <button
            type="button"
            onClick={() => {
              setMode((m) => (m === "login" ? "signup" : "login"));
              setError(null);
              setMessage(null);
            }}
            className="text-xs font-medium text-ink-muted hover:text-brand"
          >
            {mode === "login"
              ? "אין לך עדיין חשבון? לחצי להרשמה"
              : "כבר יש לך חשבון? חזרה להתחברות"}
          </button>
        </div>
      </div>
    </div>
  );
}
