import { CircleCheck, CircleDashed, Clock, History, TriangleAlert, type LucideIcon } from "lucide-react";
import type { Station } from "@/shared/api/schemas";
import { StatusTag, type Tone } from "@/shared/components/StatusTag";
import { FRESHNESS, FRESHNESS_HINT, FRESHNESS_LABEL, freshnessOf, type Freshness } from "./freshness";

const LOOK: Record<Freshness, { tone: Tone; icon: LucideIcon }> = {
  [FRESHNESS.FRESH]: { tone: "ok", icon: CircleCheck },
  [FRESHNESS.DELAYED]: { tone: "delay", icon: Clock },
  [FRESHNESS.NO_DATA]: { tone: "fault", icon: TriangleAlert },
  [FRESHNESS.HISTORICAL]: { tone: "neutral", icon: History },
};

/** Frescura de la última lectura, con icono y texto. Sin ninguna lectura: «Sin lecturas». */
export function FreshnessTag({ station, now }: { station: Station; now: number }) {
  if (station.last_seen === null) {
    return (
      <StatusTag tone="neutral" icon={CircleDashed} title="La estación está registrada pero nunca envió lecturas">
        Sin lecturas
      </StatusTag>
    );
  }
  const freshness = freshnessOf(station.last_seen, now, station.source);
  const look = LOOK[freshness];
  return (
    <StatusTag tone={look.tone} icon={look.icon} title={FRESHNESS_HINT[freshness]}>
      {FRESHNESS_LABEL[freshness]}
    </StatusTag>
  );
}
