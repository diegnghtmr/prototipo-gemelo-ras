import { CircleAlert } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/shared/lib/utils";

/** Vacío: qué es, por qué está vacío y qué hacer. */
export function EmptyState({ title, children, className }: { title: string; children?: ReactNode; className?: string }) {
  return (
    <div className={cn("rounded-md border border-dashed border-rule-strong px-4 py-6", className)}>
      <p className="label-md text-ink">{title}</p>
      {children && <div className="mt-1 max-w-prose text-body-sm text-ink-2">{children}</div>}
    </div>
  );
}

/** Error: qué no se pudo hacer y cómo seguir. */
export function ErrorState({ title, detail, onRetry }: { title: string; detail?: string; onRetry: () => void }) {
  return (
    <div role="alert" className="flex flex-wrap items-start gap-3 rounded-md bg-fault-wash px-4 py-3 text-fault">
      <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p className="label-md">{title}</p>
        <p className="text-body-sm text-ink-2">{detail ?? "El servicio no respondió. Revise que el API esté en marcha y vuelva a intentarlo."}</p>
      </div>
      <button
        type="button"
        onClick={onRetry}
        className="h-9 rounded border border-control-edge bg-sheet px-3 text-body-sm font-semibold text-ink [@media(hover:hover)]:hover:bg-inset"
      >
        Reintentar
      </button>
    </div>
  );
}
