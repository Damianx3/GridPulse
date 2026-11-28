"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  return (
    <button
      type="button"
      onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
      className="
        flex h-9 w-9 items-center justify-center
        rounded-lg border border-neutral-200
        bg-white text-neutral-700
        transition-colors
        hover:bg-neutral-50
        dark:border-neutral-800
        dark:bg-neutral-950
        dark:text-neutral-300
        dark:hover:bg-neutral-900
      "
      aria-label="Toggle theme"
    >
      <Sun size={17} className="hidden dark:block" aria-hidden="true" />
      <Moon size={17} className="block dark:hidden" aria-hidden="true" />
    </button>
  );
}
