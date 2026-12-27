"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  BookOpen,
  ChefHat,
  LogOut,
  Plus,
  ShoppingBasket,
  Sparkles,
  X,
} from "lucide-react";
import { isLocalMode } from "@/lib/store";
import { createClient } from "@/lib/supabase/client";

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [localBannerOpen, setLocalBannerOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const isCookingMode = pathname.endsWith("/cook");
  const isLoginPage = pathname === "/login";
  const localMode = isLocalMode();

  useEffect(() => {
    // Register service worker for PWA installability
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
    if (localMode) {
      const dismissed = sessionStorage.getItem("dismiss_local_banner");
      if (!dismissed) setLocalBannerOpen(true);
    }
  }, [localMode]);

  async function handleLogout() {
    if (localMode) return;
    setLoggingOut(true);
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
      router.push("/login");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  if (isCookingMode || isLoginPage) {
    return <main className="min-h-dvh">{children}</main>;
  }

  const navItems = [
    { href: "/", label: "המתכונים", icon: BookOpen, active: pathname === "/" },
    {
      href: "/recipes/new",
      label: "מתכון חדש",
      icon: Plus,
      active: pathname === "/recipes/new",
      primary: true,
    },
    {
      href: "/shopping",
      label: "קניות",
      icon: ShoppingBasket,
      active: pathname.startsWith("/shopping"),
    },
  ];

  return (
    <div className="min-h-dvh flex flex-col bg-cream">
      {/* Desktop Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-border-warm bg-cream/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link
            href="/"
            className="flex items-center gap-2.5 text-ink transition hover:opacity-85"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand text-white shadow-sm">
              <ChefHat className="h-5 w-5" />
            </span>
            <span className="flex flex-col leading-tight">
              <span className="text-lg font-extrabold tracking-tight">
                המתכונים שלי
              </span>
              <span className="text-[11px] font-medium text-ink-muted">
                YummyRecipes
              </span>
            </span>
          </Link>

          <nav className="hidden items-center gap-2 md:flex">
            {navItems.map((item) => {
              const Icon = item.icon;
              if (item.primary) {
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="ms-2 inline-flex items-center gap-2 rounded-full bg-brand px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-hover"
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </Link>
                );
              }
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition ${
                    item.active
                      ? "bg-surface-soft text-ink font-semibold"
                      : "text-ink-muted hover:bg-surface-soft hover:text-ink"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}

            {!localMode && (
              <button
                onClick={handleLogout}
                disabled={loggingOut}
                className="ms-2 inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-sm text-ink-muted transition hover:bg-surface-soft hover:text-ink disabled:opacity-50"
                title="התנתקות"
              >
                <LogOut className="h-4 w-4" />
                יציאה
              </button>
            )}
          </nav>

          {!localMode && (
            <button
              onClick={handleLogout}
              disabled={loggingOut}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full text-ink-muted hover:bg-surface-soft md:hidden"
              aria-label="יציאה"
            >
              <LogOut className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Local Demo Banner */}
        {localBannerOpen && (
          <div className="border-t border-border-warm bg-olive-soft/70 px-4 py-2 text-xs text-ink">
            <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
              <p className="flex items-center gap-2">
                <Sparkles className="h-3.5 w-3.5 shrink-0 text-olive" />
                <span>
                  מצב תצוגה מקומי פעיל — המתכונים נשמרים בדפדפן. כשתרצי סנכרון
                  מהטלפון ומחוץ לבית, חברי את Supabase ב-
                  <code dir="ltr" className="rounded bg-white/70 px-1 py-0.5 font-mono text-[11px]">
                    .env.local
                  </code>
                  .
                </span>
              </p>
              <button
                onClick={() => {
                  setLocalBannerOpen(false);
                  sessionStorage.setItem("dismiss_local_banner", "1");
                }}
                className="shrink-0 rounded-full p-1 text-ink-muted hover:bg-white/60"
                aria-label="סגירה"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-28 pt-6 sm:px-6 md:pb-12">
        {children}
      </main>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="ניווט ראשי"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-border-warm bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
      >
        <div className="grid grid-cols-3 h-16 items-center px-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            if (item.primary) {
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="flex flex-col items-center justify-center gap-0.5"
                >
                  <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-brand text-white shadow-sm">
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="text-[11px] font-semibold text-brand">
                    {item.label}
                  </span>
                </Link>
              );
            }
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center justify-center gap-1 py-1 ${
                  item.active ? "text-brand" : "text-ink-muted"
                }`}
              >
                <Icon className="h-5 w-5" />
                <span className="text-[11px] font-medium">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
