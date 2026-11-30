import type { KeyValueStore } from "./types";

/**
 * Vast voorvoegsel voor ALLE sleutels van deze app. De Upstash-databank wordt
 * gedeeld met een andere app (drankbestelling); zo komen onze sleutels nooit
 * in de weg van de hare. Verander dit niet: bestaande gegevens zouden dan
 * onvindbaar worden.
 */
export const KEY_PREFIX = "home-assistent:";

/** Zet het voorvoegsel voor elke sleutel, zodat de rest van de code er niets van hoeft te weten. */
export function createPrefixedStore(inner: KeyValueStore, prefix: string = KEY_PREFIX): KeyValueStore {
  const k = (key: string) => `${prefix}${key}`;
  return {
    get: (key) => inner.get(k(key)),
    set: (key, value) => inner.set(k(key), value),
    delete: (key) => inner.delete(k(key)),
    setIfAbsent: (key, value, ttlSeconds) => inner.setIfAbsent(k(key), value, ttlSeconds),
  };
}
