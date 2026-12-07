import type { ChartPoint } from "@/features/time-series";

const WIDTH = 112;
const HEIGHT = 28;
const PAD = 3;

/** Trazo de tendencia sin ejes; corta la línea donde faltan datos. Decorativo: el texto lleva los valores. */
export function Sparkline({ points }: { points: readonly ChartPoint[] }) {
  const real = points.filter((p) => p.v !== null) as { t: number; v: number }[];
  if (real.length < 2) return <svg aria-hidden="true" width={WIDTH} height={HEIGHT} />;
  const t0 = real[0]!.t;
  const t1 = real[real.length - 1]!.t;
  const values = real.map((p) => p.v);
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const x = (t: number) => PAD + ((t - t0) / Math.max(t1 - t0, 1)) * (WIDTH - 2 * PAD);
  const y = (v: number) => (hi === lo ? HEIGHT / 2 : PAD + (1 - (v - lo) / (hi - lo)) * (HEIGHT - 2 * PAD));

  let d = "";
  let pen = false;
  for (const p of points) {
    if (p.v === null) {
      pen = false;
      continue;
    }
    d += `${pen ? "L" : "M"}${x(p.t).toFixed(1)} ${y(p.v).toFixed(1)}`;
    pen = true;
  }
  const last = real[real.length - 1]!;
  return (
    <svg aria-hidden="true" width={WIDTH} height={HEIGHT} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="overflow-visible">
      <path d={d} fill="none" stroke="var(--series)" strokeWidth={1.5} strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={x(last.t)} cy={y(last.v)} r={2.5} fill="var(--series)" />
    </svg>
  );
}
