"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  List,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Sun,
  Timer,
  X,
} from "lucide-react";
import { getRecipe } from "@/lib/store";
import { Recipe, formatIngredientLine } from "@/lib/types";

interface ActiveTimer {
  id: string;
  label: string;
  totalSeconds: number;
  remainingSeconds: number;
  running: boolean;
  finished: boolean;
}

function playChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const tones = [523.25, 659.25, 783.99];
    tones.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.15, ctx.currentTime + idx * 0.2);
      gain.gain.exponentialRampToValueAtTime(
        0.001,
        ctx.currentTime + idx * 0.2 + 0.5
      );
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + idx * 0.2);
      osc.stop(ctx.currentTime + idx * 0.2 + 0.55);
    });
  } catch {
    // Audio playback blocked silently
  }
}

function formatClock(seconds: number): string {
  const safe = Math.max(0, seconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export default function CookingModePage() {
  const params = useParams<{ id: string }>();
  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [loading, setLoading] = useState(true);
  const [stepIndex, setStepIndex] = useState(0);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [usedIngredients, setUsedIngredients] = useState<Set<string>>(new Set());
  const [wakeLockState, setWakeLockState] = useState<
    "active" | "unsupported" | "idle"
  >("idle");
  const wakeLockRef = useRef<{ release: () => Promise<void> } | null>(null);
  const [timers, setTimers] = useState<ActiveTimer[]>([]);

  useEffect(() => {
    let active = true;
    getRecipe(params.id)
      .then((data) => {
        if (active) setRecipe(data);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [params.id]);

  // Request Screen Wake Lock while cooking
  useEffect(() => {
    let cancelled = false;

    async function requestWakeLock() {
      if (typeof navigator === "undefined" || !("wakeLock" in navigator)) {
        setWakeLockState("unsupported");
        return;
      }
      try {
        const nav = navigator as Navigator & {
          wakeLock: {
            request: (type: "screen") => Promise<{ release: () => Promise<void> }>;
          };
        };
        const sentinel = await nav.wakeLock.request("screen");
        if (cancelled) {
          await sentinel.release();
          return;
        }
        wakeLockRef.current = sentinel;
        setWakeLockState("active");
      } catch {
        setWakeLockState("unsupported");
      }
    }

    requestWakeLock();

    const handleVisibility = () => {
      if (document.visibilityState === "visible") requestWakeLock();
    };
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", handleVisibility);
      wakeLockRef.current?.release().catch(() => {});
    };
  }, []);

  // Tick timers every second
  useEffect(() => {
    const hasRunning = timers.some((t) => t.running);
    if (!hasRunning) return;

    const interval = setInterval(() => {
      setTimers((prev) =>
        prev.map((timer) => {
          if (!timer.running) return timer;
          const next = timer.remainingSeconds - 1;
          if (next <= 0) {
            playChime();
            return {
              ...timer,
              remainingSeconds: 0,
              running: false,
              finished: true,
            };
          }
          return { ...timer, remainingSeconds: next };
        })
      );
    }, 1000);

    return () => clearInterval(interval);
  }, [timers]);

  // Keyboard navigation on desktop
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!recipe) return;
      if (e.key === "ArrowLeft") {
        setStepIndex((i) => Math.min(recipe.steps.length - 1, i + 1));
      } else if (e.key === "ArrowRight") {
        setStepIndex((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [recipe]);

  function startStepTimer(stepNum: number, minutes: number) {
    const id = `step-${stepNum}`;
    setTimers((prev) => {
      const existing = prev.find((t) => t.id === id);
      if (existing) {
        return prev.map((t) =>
          t.id === id ? { ...t, running: true, finished: false } : t
        );
      }
      return [
        ...prev,
        {
          id,
          label: `שלב ${stepNum}`,
          totalSeconds: minutes * 60,
          remainingSeconds: minutes * 60,
          running: true,
          finished: false,
        },
      ];
    });
  }

  function toggleTimer(id: string) {
    setTimers((prev) =>
      prev.map((t) => (t.id === id ? { ...t, running: !t.running } : t))
    );
  }

  function resetTimer(id: string) {
    setTimers((prev) =>
      prev.map((t) =>
        t.id === id
          ? {
              ...t,
              remainingSeconds: t.totalSeconds,
              running: false,
              finished: false,
            }
          : t
      )
    );
  }

  function removeTimer(id: string) {
    setTimers((prev) => prev.filter((t) => t.id !== id));
  }

  if (loading) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#1d1917] text-[#faf7f2]">
        <Loader2 className="h-8 w-8 animate-spin text-[#e07a5f]" />
      </div>
    );
  }

  if (!recipe || recipe.steps.length === 0) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center bg-[#1d1917] px-6 text-center text-[#faf7f2]">
        <p className="text-lg font-bold">לא נמצאו שלבים להצגה</p>
        <Link
          href={recipe ? `/recipes/${recipe.id}` : "/"}
          className="mt-4 rounded-full bg-[#e07a5f] px-6 py-2.5 text-sm font-bold text-white"
        >
          חזרה
        </Link>
      </div>
    );
  }

  const totalSteps = recipe.steps.length;
  const currentStep = recipe.steps[stepIndex];
  const progress = Math.round(((stepIndex + 1) / totalSteps) * 100);

  return (
    <div className="flex min-h-dvh flex-col bg-[#1d1917] text-[#faf7f2]">
      {/* Top Bar */}
      <header className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            href={`/recipes/${recipe.id}`}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
            aria-label="יציאה ממצב בישול"
          >
            <X className="h-5 w-5" />
          </Link>
          <div className="min-w-0">
            <h1 className="truncate text-sm font-bold text-white sm:text-base">
              {recipe.title}
            </h1>
            <p className="text-xs text-white/60">
              שלב {stepIndex + 1} מתוך {totalSteps}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`hidden items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium sm:inline-flex ${
              wakeLockState === "active"
                ? "bg-[#566b46]/40 text-[#cfe0c0]"
                : "bg-white/10 text-white/60"
            }`}
            title={
              wakeLockState === "active"
                ? "המסך יישאר דולק בזמן הבישול"
                : "המכשיר לא תומך בהשארת מסך דולק"
            }
          >
            <Sun className="h-3.5 w-3.5" />
            {wakeLockState === "active" ? "מסך דולק" : "רגיל"}
          </span>

          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-xs font-bold text-white transition hover:bg-white/20"
          >
            <List className="h-4 w-4" />
            מרכיבים
          </button>
        </div>
      </header>

      {/* Progress Bar */}
      <div className="h-1.5 w-full bg-white/10">
        <div
          className="h-full bg-[#e07a5f] transition-all duration-300"
          style={{ width: `${progress}%` }}
        />
      </div>

      {/* Main Step Display */}
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center px-6 py-10 text-center">
        <span className="mb-6 inline-flex h-12 w-12 items-center justify-center rounded-full bg-[#e07a5f] text-lg font-extrabold text-white shadow-lg">
          {currentStep.step_number}
        </span>

        <p className="text-2xl font-medium leading-[1.6] text-[#faf7f2] sm:text-3xl md:text-4xl">
          {currentStep.instruction}
        </p>

        {currentStep.duration_minutes && (
          <button
            type="button"
            onClick={() =>
              startStepTimer(
                currentStep.step_number,
                currentStep.duration_minutes!
              )
            }
            className="mt-8 inline-flex items-center gap-2.5 rounded-full bg-white/12 px-6 py-3 text-base font-bold text-[#ffd6c9] transition hover:bg-white/20"
          >
            <Timer className="h-5 w-5" />
            הפעלת טיימר: {currentStep.duration_minutes} דק׳
          </button>
        )}

        {/* Step dots */}
        <div className="mt-10 flex flex-wrap items-center justify-center gap-2">
          {recipe.steps.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setStepIndex(idx)}
              className={`h-2.5 rounded-full transition-all ${
                idx === stepIndex
                  ? "w-8 bg-[#e07a5f]"
                  : idx < stepIndex
                  ? "w-2.5 bg-[#e07a5f]/50"
                  : "w-2.5 bg-white/20"
              }`}
              aria-label={`מעבר לשלב ${idx + 1}`}
            />
          ))}
        </div>
      </main>

      {/* Active Timers Strip */}
      {timers.length > 0 && (
        <div className="border-t border-white/10 bg-[#27221f] px-4 py-3">
          <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-center gap-2.5">
            {timers.map((timer) => (
              <div
                key={timer.id}
                className={`flex items-center gap-3 rounded-full px-4 py-2 text-sm font-bold ${
                  timer.finished
                    ? "animate-pulse bg-[#e07a5f] text-white"
                    : "bg-white/10 text-white"
                }`}
              >
                <span className="text-xs opacity-80">{timer.label}</span>
                <span dir="ltr" className="font-mono text-base tabular-nums">
                  {timer.finished ? "הזמן עבר!" : formatClock(timer.remainingSeconds)}
                </span>
                {!timer.finished && (
                  <button
                    type="button"
                    onClick={() => toggleTimer(timer.id)}
                    className="rounded-full bg-white/15 p-1 hover:bg-white/25"
                    aria-label={timer.running ? "השהיה" : "המשך"}
                  >
                    {timer.running ? (
                      <Pause className="h-3.5 w-3.5" />
                    ) : (
                      <Play className="h-3.5 w-3.5" />
                    )}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => resetTimer(timer.id)}
                  className="rounded-full bg-white/15 p-1 hover:bg-white/25"
                  aria-label="איפוס"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => removeTimer(timer.id)}
                  className="rounded-full p-1 opacity-70 hover:opacity-100"
                  aria-label="סגירת טיימר"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Bottom Controls */}
      <footer className="border-t border-white/10 px-4 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-6">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-4">
          <button
            type="button"
            disabled={stepIndex === 0}
            onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
            className="inline-flex items-center gap-2 rounded-full bg-white/10 px-5 py-3.5 text-sm font-bold text-white transition hover:bg-white/20 disabled:opacity-30"
          >
            <ChevronRight className="h-5 w-5" />
            הקודם
          </button>

          {stepIndex < totalSteps - 1 ? (
            <button
              type="button"
              onClick={() =>
                setStepIndex((i) => Math.min(totalSteps - 1, i + 1))
              }
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-[#e07a5f] px-6 py-3.5 text-base font-bold text-white shadow-lg transition hover:bg-[#cf6b51] sm:flex-initial sm:min-w-[180px]"
            >
              הבא
              <ChevronLeft className="h-5 w-5" />
            </button>
          ) : (
            <Link
              href={`/recipes/${recipe.id}`}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-[#566b46] px-6 py-3.5 text-base font-bold text-white shadow-lg transition hover:bg-[#495c3b] sm:flex-initial sm:min-w-[180px]"
            >
              <Check className="h-5 w-5" />
              בתיאבון! סיום
            </Link>
          )}
        </div>
      </footer>

      {/* Ingredients Slide-over Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex">
          <div
            className="flex-1 bg-black/60 backdrop-blur-xs"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="flex w-full max-w-sm flex-col bg-[#26211e] text-[#faf7f2] shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
              <h2 className="text-lg font-extrabold">מרכיבים</h2>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="rounded-full bg-white/10 p-2 text-white hover:bg-white/20"
                aria-label="סגירה"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <ul className="flex-1 divide-y divide-white/10 overflow-y-auto px-5 py-2">
              {recipe.ingredients.map((ing) => {
                const done = usedIngredients.has(ing.id);
                return (
                  <li key={ing.id}>
                    <button
                      type="button"
                      onClick={() =>
                        setUsedIngredients((prev) => {
                          const next = new Set(prev);
                          if (next.has(ing.id)) next.delete(ing.id);
                          else next.add(ing.id);
                          return next;
                        })
                      }
                      className="flex w-full items-start gap-3 py-3.5 text-start"
                    >
                      <span
                        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                          done
                            ? "border-[#e07a5f] bg-[#e07a5f] text-white"
                            : "border-white/30"
                        }`}
                      >
                        {done && <Check className="h-3.5 w-3.5" />}
                      </span>
                      <span
                        className={`text-base ${
                          done ? "text-white/40 line-through" : "text-white"
                        }`}
                      >
                        {formatIngredientLine(ing)}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </aside>
        </div>
      )}
    </div>
  );
}
