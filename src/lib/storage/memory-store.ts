import type { KeyValueStore } from "./types";

/**
 * Opslag in het geheugen, voor lokaal testen zonder databank.
 * Alles verdwijnt als de server herstart.
 * We bewaren een kopie (JSON) zodat het zich gedraagt als een echte databank.
 */
export function createMemoryStore(map: Map<string, string> = sharedMap()): KeyValueStore {
  return {
    async get<T>(key: string) {
      const raw = map.get(key);
      return raw === undefined ? null : (JSON.parse(raw) as T);
    },
    async set<T>(key: string, value: T) {
      map.set(key, JSON.stringify(value));
    },
    async delete(key: string) {
      map.delete(key);
    },
    // Verlopen negeren we hier: de opslag in het geheugen leeft toch maar kort.
    async setIfAbsent<T>(key: string, value: T) {
      if (map.has(key)) return false;
      map.set(key, JSON.stringify(value));
      return true;
    },
  };
}

// `next dev` laadt modules opnieuw bij elke wijziging; via globalThis blijft de data bestaan.
function sharedMap(): Map<string, string> {
  const g = globalThis as typeof globalThis & { __memoryStore?: Map<string, string> };
  g.__memoryStore ??= new Map();
  return g.__memoryStore;
}
