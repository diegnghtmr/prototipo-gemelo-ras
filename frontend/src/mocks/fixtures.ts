import type {
  Health,
  LatestReading,
  RawMessage,
  Source,
  Station,
  Summary,
  Variable,
} from "@/shared/api/schemas";

/**
 * Datos de ejemplo con la forma exacta del contrato del API (horas ISO 8601 UTC).
 * Clave de estación: `<origen>:<sitio del tópico>/<unidad productiva>/<estanque>`.
 */

const MIN = 60_000;
const HOUR = 3_600_000;

export const variables: Variable[] = [
  { key: "oxd", name: "Oxígeno disuelto", unit: "mg/L", known: true },
  { key: "t_agua", name: "Temperatura del agua", unit: "°C", known: true },
  { key: "t_amb", name: "Temperatura ambiente", unit: "°C", known: true },
  { key: "ph", name: "pH", unit: "", known: true },
  { key: "turbidez", name: "Turbidez", unit: "NTU", known: true },
  // Llegó en un mensaje de Tebaida 1 pero no está en el catálogo.
  { key: "cond", name: "cond", unit: "", known: false },
];

const iso = (ms: number) => new Date(ms).toISOString();

/** Inicio del conjunto de prueba: 2024-01-01 00:00 en Bogotá (05:00 UTC). */
const PRUEBA_START = Date.parse("2024-01-01T05:00:00Z");
const PRUEBA_ROWS = 4383;
export const PRUEBA_LAST = PRUEBA_START + (PRUEBA_ROWS - 1) * HOUR;

export const KEYS = {
  MONTERIA: "prueba:Monteria/1/1",
  TEBAIDA_1: "broker:Tebaida/1/1",
  TEBAIDA_2: "broker:Tebaida/1/2",
  CIRCASIA: "broker:Circasia/2/7",
  MONTENEGRO: "broker:Montenegro/1/3",
} as const;

export function stationsFor(source: Source, now = Date.now()): Station[] {
  if (source === "prueba") {
    return [
      {
        key: KEYS.MONTERIA,
        source: "prueba",
        productive_unit: "1",
        pond: "1",
        topic: "ES/Monteria/1/MED/LECTURA",
        first_seen: iso(PRUEBA_START),
        last_seen: iso(PRUEBA_LAST),
        configured: false,
      },
    ];
  }
  return [
    {
      key: KEYS.TEBAIDA_1,
      source: "broker",
      productive_unit: "1",
      pond: "1",
      topic: "ES/Tebaida/1/MED/LECTURA",
      first_seen: iso(now - 9 * 24 * HOUR),
      last_seen: iso(now - 2 * MIN),
      configured: true,
    },
    {
      key: KEYS.TEBAIDA_2,
      source: "broker",
      productive_unit: "1",
      pond: "2",
      topic: "ES/Tebaida/1/MED/LECTURA",
      first_seen: iso(now - 9 * 24 * HOUR),
      last_seen: iso(now - 3 * HOUR),
      configured: true,
    },
    {
      key: KEYS.CIRCASIA,
      source: "broker",
      productive_unit: "2",
      pond: "7",
      topic: "ES/Circasia/2/MED/LECTURA",
      first_seen: iso(now - 40 * MIN),
      last_seen: iso(now - 20 * MIN),
      configured: false,
    },
    {
      key: KEYS.MONTENEGRO,
      source: "broker",
      productive_unit: "1",
      pond: "3",
      topic: "ES/Montenegro/1/MED/LECTURA",
      first_seen: null,
      last_seen: null,
      configured: true,
    },
  ];
}

function reading(
  station_key: string,
  variable: string,
  value: number,
  unit: string,
  time: number,
  raw_message_id: number,
): LatestReading {
  return { station_key, variable, value, unit, time: iso(time), received_at: iso(time + 20_000), raw_message_id };
}

export function latestFor(source: Source, station: string | null, now = Date.now()): LatestReading[] {
  const all: LatestReading[] =
    source === "prueba"
      ? [
          reading(KEYS.MONTERIA, "oxd", 5.9, "mg/L", PRUEBA_LAST, 500),
          reading(KEYS.MONTERIA, "t_agua", 28.4, "°C", PRUEBA_LAST, 500),
          reading(KEYS.MONTERIA, "t_amb", 27.1, "°C", PRUEBA_LAST, 500),
          reading(KEYS.MONTERIA, "ph", 7.6, "", PRUEBA_LAST, 500),
          reading(KEYS.MONTERIA, "turbidez", 14.2, "NTU", PRUEBA_LAST, 500),
        ]
      : [
          // Tebaida 1: sin pH ni turbidez (faltan, no valen 0) y con una variable no reconocida.
          reading(KEYS.TEBAIDA_1, "oxd", 6.4, "mg/L", now - 2 * MIN, 912),
          reading(KEYS.TEBAIDA_1, "t_agua", 27.8, "°C", now - 2 * MIN, 912),
          reading(KEYS.TEBAIDA_1, "t_amb", 24.3, "°C", now - 2 * MIN, 912),
          reading(KEYS.TEBAIDA_1, "cond", 412, "", now - 2 * MIN, 912),
          reading(KEYS.TEBAIDA_2, "oxd", 4.1, "mg/L", now - 3 * HOUR, 908),
          reading(KEYS.CIRCASIA, "t_agua", 26.2, "°C", now - 20 * MIN, 910),
        ];
  return station ? all.filter((r) => r.station_key === station) : all;
}

/** Generador pseudoaleatorio determinista (mulberry32). */
function rng(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const PROFILE: Record<string, { base: number; amp: number; noise: number; decimals: number }> = {
  oxd: { base: 5.8, amp: 1.4, noise: 0.25, decimals: 2 },
  t_agua: { base: 28, amp: 1.8, noise: 0.2, decimals: 1 },
  t_amb: { base: 27, amp: 4.5, noise: 0.6, decimals: 1 },
  ph: { base: 7.5, amp: 0.4, noise: 0.05, decimals: 2 },
  turbidez: { base: 15, amp: 4, noise: 1.5, decimals: 1 },
};

export interface MockPoint {
  time: string;
  value: number;
}

/** Serie horaria; `gaps` son tramos [inicio, fin) de horas sin lectura. */
function hourly(variable: string, startMs: number, rows: number, gaps: ReadonlyArray<readonly [number, number]>): MockPoint[] {
  const profile = PROFILE[variable] ?? { base: 10, amp: 1, noise: 0.1, decimals: 2 };
  const random = rng(variable.length * 7919 + variable.charCodeAt(0));
  const out: MockPoint[] = [];
  for (let i = 0; i < rows; i += 1) {
    const random1 = random();
    if (gaps.some(([from, to]) => i >= from && i < to)) continue;
    const hourOfDay = (i % 24) / 24;
    const value = profile.base + profile.amp * Math.sin(2 * Math.PI * (hourOfDay - 0.3)) + (random1 - 0.5) * 2 * profile.noise;
    out.push({ time: iso(startMs + i * HOUR), value: Number(value.toFixed(profile.decimals)) });
  }
  return out;
}

/** Montería 2024: 4.383 filas horarias con un hueco de dos días (como pasa con sensores reales). */
export function pruebaSeries(variable: string): MockPoint[] {
  return hourly(variable, PRUEBA_START, PRUEBA_ROWS, [[1500, 1548]]);
}

/** Broker: 9 días de lecturas cada 15 min hasta ahora, con un corte de ~6 h. */
export function brokerSeries(variable: string, now = Date.now()): MockPoint[] {
  const step = 15 * MIN;
  const rows = (9 * 24 * HOUR) / step;
  const start = now - 2 * MIN - rows * step;
  const gapStart = rows - 4 * 24 * 4;
  const profile = PROFILE[variable] ?? { base: 10, amp: 1, noise: 0.1, decimals: 2 };
  const random = rng(variable.length * 104729 + variable.charCodeAt(0));
  const out: MockPoint[] = [];
  for (let i = 0; i < rows; i += 1) {
    const r = random();
    if (i >= gapStart && i < gapStart + 24) continue;
    const hourOfDay = (((start + i * step) / HOUR) % 24) / 24;
    const value = profile.base + profile.amp * Math.sin(2 * Math.PI * (hourOfDay - 0.3)) + (r - 0.5) * 2 * profile.noise;
    out.push({ time: iso(start + i * step), value: Number(value.toFixed(profile.decimals)) });
  }
  return out;
}

export function messagesFor(source: Source, now = Date.now()): RawMessage[] {
  if (source === "prueba") {
    return Array.from({ length: 6 }, (_, i) => {
      const t = PRUEBA_LAST - i * HOUR;
      return {
        id: 500 - i,
        received_at: iso(now - (i + 1) * 20_000),
        topic: "ES/Monteria/1/MED/LECTURA",
        payload: JSON.stringify({
          unidad_productiva: 1,
          estanque_id: 1,
          t_medida: new Date(t).toISOString().replace("Z", "-00:00").replace("-00:00", "+00:00"),
          valores: { oxd: 5.9, t_agua: 28.4, t_amb: 27.1, ph: 7.6, turbidez: 14.2 },
        }),
        status: "valid",
        error: null,
      };
    });
  }
  return [
    {
      id: 913,
      received_at: iso(now - 1 * MIN),
      topic: "ES/Circasia/2/MED/LECTURA",
      payload: '{"unidad_productiva":2,"estanque_id":7,"t_medida":"2026-12-07 15:01:00","valores":{"t_agua":26.1,"oxd":"error"}}',
      status: "valid",
      error: "Valor no numérico descartado: oxd='error'",
    },
    {
      id: 912,
      received_at: iso(now - 2 * MIN),
      topic: "ES/Tebaida/1/MED/LECTURA",
      payload: '{"unidad_productiva":1,"estanque_id":1,"t_medida":"2026-12-07 14:58:00","valores":{"oxd":6.4,"t_agua":27.8,"t_amb":24.3,"cond":412}}',
      status: "valid",
      error: null,
    },
    {
      id: 911,
      received_at: iso(now - 9 * MIN),
      topic: "ES/Tebaida/1/MED/LECTURA",
      payload: "oxd=6.1;t_agua=27.9",
      status: "quarantine",
      error: "El mensaje no es JSON válido (Expecting value: line 1 column 1).",
    },
    {
      id: 910,
      received_at: iso(now - 20 * MIN),
      topic: "ES/Circasia/7/MED/LECTURA",
      payload: '{"unidad_productiva":2,"estanque_id":7,"t_medida":"2026-12-07 14:40:00","valores":{"t_agua":26.2}}',
      status: "valid",
      error: null,
    },
    {
      id: 909,
      received_at: iso(now - 35 * MIN),
      topic: "ES/Tebaida/2/MED/LECTURA",
      payload: '{"unidad_productiva":1,"estanque_id":2,"valores":{"oxd":4.0}}',
      status: "quarantine",
      error: "Falta la clave obligatoria «t_medida».",
    },
    {
      id: 908,
      received_at: iso(now - 3 * HOUR),
      topic: "ES/Tebaida/2/MED/LECTURA",
      payload: '{"unidad_productiva":1,"estanque_id":2,"t_medida":"2026-12-07 11:55:00","valores":{"oxd":4.1}}',
      status: "valid",
      error: null,
    },
  ];
}

export function healthFor(now = Date.now()): Health {
  return {
    status: "ok",
    db: true,
    sources: {
      broker: { connected: true, last_message_at: iso(now - 2 * MIN) },
      prueba: { connected: true, last_message_at: iso(now - 20_000) },
    },
  };
}

export function summaryFor(source: Source): Summary {
  const messages = messagesFor(source);
  const times = messages.map((m) => Date.parse(m.received_at));
  return {
    source,
    valid_messages: source === "prueba" ? 4383 : messages.filter((m) => m.status === "valid").length,
    quarantined_messages: messages.filter((m) => m.status === "quarantine").length,
    readings: source === "prueba" ? 21915 : 6,
    stations: stationsFor(source).length,
    first_received_at: times.length ? iso(Math.min(...times)) : null,
    last_received_at: times.length ? iso(Math.max(...times)) : null,
  };
}

export function messageById(id: number): RawMessage | undefined {
  return [...messagesFor("broker"), ...messagesFor("prueba")].find((m) => m.id === id);
}
