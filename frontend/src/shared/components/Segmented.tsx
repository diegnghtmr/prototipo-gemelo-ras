import { ToggleGroup } from "radix-ui";
import type { ReactNode } from "react";
import { cn } from "@/shared/lib/utils";

export interface SegmentedOption<T extends string> {
  value: T;
  label: ReactNode;
  /** Nombre accesible cuando la etiqueta visible no basta (por ejemplo, lleva un conteo). */
  ariaLabel?: string;
}

interface SegmentedProps<T extends string> {
  value: T;
  onChange: (value: T) => void;
  options: readonly SegmentedOption<T>[];
  /** Nombre del grupo para lectores de pantalla. */
  label: string;
  className?: string;
}

/**
 * Control segmentado (DESIGN.md, Components): opciones excluyentes y siempre visibles.
 * Cada opción es un `radio`; un grupo nunca queda sin opción elegida.
 */
export function Segmented<T extends string>({ value, onChange, options, label, className }: SegmentedProps<T>) {
  return (
    <ToggleGroup.Root
      type="single"
      value={value}
      onValueChange={(next) => {
        const option = options.find((o) => o.value === next);
        if (option) onChange(option.value);
      }}
      aria-label={label}
      className={cn("inline-flex max-w-full flex-wrap gap-0.5 rounded-md bg-inset p-0.5", className)}
    >
      {options.map((option) => (
        <ToggleGroup.Item
          key={option.value}
          value={option.value}
          aria-label={option.ariaLabel}
          className={cn(
            "inline-flex h-9 min-w-11 items-center justify-center gap-1.5 rounded px-3 text-body-sm font-medium whitespace-nowrap text-ink-2",
            "transition-colors duration-100 ease-(--ease-out)",
            "[@media(hover:hover)]:hover:text-ink",
            "data-[state=on]:bg-sheet data-[state=on]:text-ink data-[state=on]:shadow-[inset_0_0_0_1px_var(--control-edge)]",
          )}
        >
          {option.label}
        </ToggleGroup.Item>
      ))}
    </ToggleGroup.Root>
  );
}
