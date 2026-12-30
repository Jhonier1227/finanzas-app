"use client";

import { useThemeStore } from "@/store/theme-store";
import { Sun, Moon } from "lucide-react";

export function ThemeToggleLogin() {
  const { darkMode, toggleDarkMode } = useThemeStore();

  return (
    <button
      type="button"
      onClick={toggleDarkMode}
      className="rounded-lg p-2 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 dark:text-zinc-400 transition-colors"
      aria-label={darkMode ? "Cambiar a modo claro" : "Cambiar a modo oscuro"}
      title={darkMode ? "Modo claro" : "Modo oscuro"}
    >
      {darkMode ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
    </button>
  );
}