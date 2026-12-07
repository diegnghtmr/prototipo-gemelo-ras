import { useState } from "react";
import { Moon, Sun } from "lucide-react";

function currentlyDark(): boolean {
  return document.documentElement.classList.contains("dark");
}

export function ThemeToggle() {
  const [dark, setDark] = useState(currentlyDark);
  const toggle = () => {
    const next = !dark;
    document.documentElement.classList.toggle("dark", next);
    try {
      window.localStorage.setItem("theme", next ? "dark" : "light");
    } catch {
      /* almacenamiento no disponible */
    }
    setDark(next);
  };
  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={dark}
      aria-label="Tema oscuro"
      title={dark ? "Cambiar a tema claro" : "Cambiar a tema oscuro"}
      className="inline-flex size-10 shrink-0 items-center justify-center rounded text-ink-2 [@media(hover:hover)]:hover:bg-inset"
    >
      {dark ? <Sun aria-hidden="true" className="size-5" strokeWidth={1.75} /> : <Moon aria-hidden="true" className="size-5" strokeWidth={1.75} />}
    </button>
  );
}
