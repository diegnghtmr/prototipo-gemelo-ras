import { useSyncExternalStore } from "react";

export const VIEWS = [
  { id: "monitoreo", label: "Monitoreo" },
  { id: "ingesta", label: "Ingesta" },
] as const;

export type ViewId = (typeof VIEWS)[number]["id"];

function read(): ViewId {
  const id = window.location.hash.replace(/^#\/?/, "");
  return VIEWS.some((v) => v.id === id) ? (id as ViewId) : "monitoreo";
}

/** Vista actual según la dirección (`#/monitoreo`, `#/ingesta`): enlazable y con Atrás del navegador. */
export function useView(): ViewId {
  return useSyncExternalStore(
    (onChange) => {
      window.addEventListener("hashchange", onChange);
      return () => window.removeEventListener("hashchange", onChange);
    },
    read,
    () => "monitoreo",
  );
}
