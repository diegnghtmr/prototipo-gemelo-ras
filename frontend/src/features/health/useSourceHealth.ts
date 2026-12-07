import { useQuery } from "@tanstack/react-query";
import { healthQuery } from "@/shared/api/queries";
import { useSelection } from "@/features/source";

export type HealthTone = "ok" | "fault" | "idle";

/** Estado del origen elegido, reducido a un titular y un tono. */
export function useSourceHealth() {
  const { source } = useSelection();
  const query = useQuery(healthQuery());
  const health = query.data?.sources[source];

  let tone: HealthTone = "idle";
  let headline = "Comprobando conexión";
  if (query.isError) {
    tone = "fault";
    headline = "Servicio sin respuesta";
  } else if (query.data) {
    if (!health) headline = "Origen sin información de estado";
    else if (health.connected) {
      tone = "ok";
      headline = "Conectado";
    } else {
      tone = "fault";
      headline = "Desconectado";
    }
  }
  return { ...query, tone, headline, health, db: query.data?.db };
}
