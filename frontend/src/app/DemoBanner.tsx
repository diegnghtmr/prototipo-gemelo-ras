import { Info } from "lucide-react";

/** Solo en la demostración pública (modo `mock`): nada de lo que se ve es un dato real. */
export const IS_DEMO = import.meta.env.MODE === "mock";

export function DemoBanner() {
  if (!IS_DEMO) return null;
  return (
    <div role="note" className="border-b border-rule bg-delay-wash">
      <p className="mx-auto flex max-w-[1440px] items-start gap-2 px-4 py-2 text-body-sm text-ink sm:px-6">
        <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-delay" />
        <span>
          <strong className="font-semibold">Demostración con datos simulados.</strong> No está conectada al broker ni a una base
          de datos: los estanques, las lecturas y los mensajes se inventaron para mostrar cómo funciona la interfaz.
        </span>
      </p>
    </div>
  );
}
