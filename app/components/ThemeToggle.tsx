"use client";

import { useEffect, useState } from "react";

type Theme = "light" | "dark";

/**
 * Theme switch. Reads the theme applied pre-paint by the inline script in
 * layout.tsx, and persists changes to localStorage under "theme".
 */
export default function ThemeToggle({ className = "", showLabel = false }: { className?: string; showLabel?: boolean }) {
  const [theme, setTheme] = useState<Theme>("light");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const current = (document.documentElement.getAttribute("data-theme") as Theme) || 
      (document.documentElement.classList.contains("dark") ? "dark" : "light");
    setTheme(current);
    if (current === "dark") {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
    setMounted(true);
  }, []);

  const toggle = () => {
    const next: Theme = theme === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    if (next === "dark") {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
    try {
      localStorage.setItem("theme", next);
    } catch {}
    setTheme(next);
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={showLabel ? undefined : theme === "dark" ? "สลับเป็นโหมดสว่าง" : "สลับเป็นโหมดมืด"}
      title={theme === "dark" ? "โหมดสว่าง" : "โหมดมืด"}
      className={showLabel ? className : `relative inline-flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-card text-muted-foreground transition-colors hover:text-foreground hover:bg-muted ${className}`}
    >
      {/* Keep markup stable pre-hydration to avoid mismatch; icon swaps after mount */}
      {!showLabel && <span className="sr-only">Toggle theme</span>}
      {mounted && theme === "dark" ? (
        <svg className={showLabel ? "h-4 w-4 text-muted-foreground" : "h-5 w-5"} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
          <circle cx="12" cy="12" r="4" />
          <path strokeLinecap="round" d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32 1.41-1.41" />
        </svg>
      ) : (
        <svg className={showLabel ? "h-4 w-4 text-muted-foreground" : "h-5 w-5"} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79Z" />
        </svg>
      )}
      {showLabel && (mounted && theme === "dark" ? "โหมดสว่าง" : "โหมดมืด")}
    </button>
  );
}
