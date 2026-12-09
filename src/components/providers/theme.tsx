"use client";

import { Moon, Sun } from "lucide-react";
import * as React from "react";
import { cn } from "@/lib/utils";

type Theme = "light" | "dark";

/** Скрипт до гидратации — без «вспышки» светлой темы. */
export const themeScript = `(function(){try{var t=localStorage.getItem('theme');if(!t){t=window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}if(t==='dark')document.documentElement.classList.add('dark');var a=localStorage.getItem('appearance-vars');if(a){var v=JSON.parse(a);for(var k in v)if(/^--[a-z]+$/.test(k)&&/^[-0-9a-z.%]+$/.test(String(v[k])))document.documentElement.style.setProperty(k,String(v[k]))}}catch(e){}})()`;

export function useTheme() {
  const [theme, setTheme] = React.useState<Theme>("light");
  React.useEffect(() => {
    setTheme(document.documentElement.classList.contains("dark") ? "dark" : "light");
  }, []);
  const toggle = React.useCallback(() => {
    const next: Theme = document.documentElement.classList.contains("dark") ? "light" : "dark";
    document.documentElement.classList.toggle("dark", next === "dark");
    try {
      localStorage.setItem("theme", next);
    } catch {}
    setTheme(next);
  }, []);
  return { theme, toggle };
}

export function ThemeToggle({ className, withLabel }: { className?: string; withLabel?: boolean }) {
  const { theme, toggle } = useTheme();
  const label = theme === "dark" ? "Светлая тема" : "Тёмная тема";
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={label}
      className={cn("inline-flex min-h-11 min-w-10 items-center justify-center gap-3 rounded-xl px-3 py-2 text-sm hover:bg-muted cursor-pointer", className)}
    >
      {theme === "dark" ? <Sun className="size-5" /> : <Moon className="size-5" />}
      {withLabel && <span>{label}</span>}
    </button>
  );
}
