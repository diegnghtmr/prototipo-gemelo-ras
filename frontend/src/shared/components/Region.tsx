import type { ReactNode } from "react";
import { cn } from "@/shared/lib/utils";

interface RegionProps {
  id: string;
  title: ReactNode;
  /** Texto de apoyo bajo el título. */
  meta?: ReactNode;
  /** Controles alineados a la derecha del título (en el celular pasan debajo). */
  actions?: ReactNode;
  className?: string;
  children: ReactNode;
}

/** Región de una vista: título de nivel 2 y contenido, separada por filetes, sin tarjeta. */
export function Region({ id, title, meta, actions, className, children }: RegionProps) {
  const titleId = `${id}-title`;
  return (
    <section id={id} aria-labelledby={titleId} className={cn("flex min-w-0 flex-col gap-3", className)}>
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
        <div className="flex min-w-0 flex-col gap-0.5">
          <h2 id={titleId} className="title-md">
            {title}
          </h2>
          {meta && <p className="text-body-sm text-ink-3">{meta}</p>}
        </div>
        {actions}
      </div>
      {children}
    </section>
  );
}
