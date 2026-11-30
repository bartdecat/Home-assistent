import type { KeyValueStore } from "@/lib/storage/types";
import { migrate, type Versioned } from "@/lib/storage/versioned";
import { brusselsDate, isStale, todayTotals, type P1Reading, type P1Today } from "./reading";

export const P1_VERSION = 1;
export const LATEST_KEY = "p1:latest";
export const dayKey = (date: string) => `p1:day:${date}`;
/** De beginstand per dag houden we 3 dagen bij. */
const DAY_TTL_SECONDS = 3 * 24 * 60 * 60;

function wrap(reading: P1Reading): Versioned<P1Reading> {
  return { version: P1_VERSION, data: reading };
}

/** Bewaart de nieuwste meting, en de eerste meting van de dag als beginstand. */
export async function saveReading(store: KeyValueStore, reading: P1Reading): Promise<void> {
  await store.set(LATEST_KEY, wrap(reading));
  await store.setIfAbsent(dayKey(brusselsDate(reading.measuredAt)), wrap(reading), DAY_TTL_SECONDS);
}

async function load(store: KeyValueStore, key: string): Promise<P1Reading | null> {
  const stored = await store.get<unknown>(key);
  return stored === null ? null : migrate<P1Reading>(stored, P1_VERSION, {});
}

export async function loadLatest(store: KeyValueStore): Promise<P1Reading | null> {
  return load(store, LATEST_KEY);
}

export async function loadDayStart(store: KeyValueStore, date: string): Promise<P1Reading | null> {
  return load(store, dayKey(date));
}

export type P1Overview = { latest: P1Reading | null; today: P1Today | null; stale: boolean };

/** Alles wat de pagina nodig heeft: laatste meting, verbruik vandaag en of de brug nog leeft. */
export async function loadOverview(store: KeyValueStore, now: number = Date.now()): Promise<P1Overview> {
  const latest = await loadLatest(store);
  if (!latest) return { latest: null, today: null, stale: false };
  const today = todayTotals(latest, await loadDayStart(store, brusselsDate(now)));
  return { latest, today, stale: isStale(latest, now) };
}
