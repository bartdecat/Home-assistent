import "server-only";
import { createMemoryStore } from "./memory-store";
import { createPrefixedStore } from "./prefixed-store";
import { createRedisStore } from "./redis-store";
import type { KeyValueStore } from "./types";

export type { KeyValueStore } from "./types";

let store: KeyValueStore | undefined;

/**
 * Geeft de opslag terug: Upstash Redis als KV_REST_API_URL en KV_REST_API_TOKEN
 * bestaan, anders lokaal een opslag in het geheugen.
 * Elke sleutel krijgt het voorvoegsel "home-assistent:" (gedeelde databank).
 */
export function getStore(): KeyValueStore {
  store ??= createPrefixedStore(createBaseStore());
  return store;
}

function createBaseStore(): KeyValueStore {
  const url = process.env.KV_REST_API_URL;
  const token = process.env.KV_REST_API_TOKEN;
  if (url && token) return createRedisStore(url, token);
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "KV_REST_API_URL en KV_REST_API_TOKEN ontbreken. Koppel een Upstash Redis-databank via Vercel Storage.",
    );
  }
  return createMemoryStore();
}
