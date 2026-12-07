import { ConnectionStatus } from "@/features/health";
import { cn } from "@/shared/lib/utils";
import { ThemeToggle } from "./ThemeToggle";
import { VIEWS, type ViewId } from "./useView";

/** Encabezado global: producto, vistas, estado del origen y tema. */
export function AppHeader({ view }: { view: ViewId }) {
  return (
    <header className="border-b border-rule bg-sheet">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-x-6 gap-y-2 px-4 py-2.5 sm:px-6">
        <div className="flex min-w-0 flex-1 items-baseline gap-2 sm:flex-none">
          <h1 className="text-body-md font-bold tracking-tight text-ink">Gemelo digital RAS</h1>
          <span className="hidden text-body-sm text-ink-3 sm:inline">Prototipo, etapa cero</span>
        </div>
        <nav aria-label="Vistas" className="order-last w-full sm:order-none sm:w-auto">
          <ul className="flex gap-1">
            {VIEWS.map((v) => {
              const current = v.id === view;
              return (
                <li key={v.id}>
                  <a
                    href={`#/${v.id}`}
                    aria-current={current ? "page" : undefined}
                    className={cn(
                      "relative inline-flex h-10 items-center rounded px-3 text-body-sm font-semibold text-ink-2",
                      "[@media(hover:hover)]:hover:bg-inset [@media(hover:hover)]:hover:text-ink",
                      current && "text-ink after:absolute after:inset-x-3 after:-bottom-2.5 after:h-[3px] after:rounded-full after:bg-tinta",
                    )}
                  >
                    {v.label}
                  </a>
                </li>
              );
            })}
          </ul>
        </nav>
        <div className="ml-auto flex min-w-0 items-center gap-3">
          <ConnectionStatus />
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
