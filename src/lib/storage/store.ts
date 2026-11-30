import "server-only";
import { createMemoryStore } from "./memory-store";
import { createRedisStore } from "./redis-store";
import type { KeyValueStore } from "./types";

export type { KeyValueStore } from "./types";

let store: KeyValueStore | undefined;

/**
 * Geeft de opslag terug: Upstash Redis als KV_REST_API_URL en KV_REST_API_TOKEN
 * bestaan, anders lokaal een opslag in het geheugen.
 */
export function getStore(): KeyValueStore {
  if (store) return store;
  const url = process.env.KV_REST_API_URL;
  const token = process.env.KV_REST_API_TOKEN;
  if (url && token) {
    store = createRedisStore(url, token);
  } else if (process.env.NODE_ENV === "production") {
    throw new Error(
      "KV_REST_API_URL en KV_REST_API_TOKEN ontbreken. Koppel een Upstash Redis-databank via Vercel Storage.",
    );
  } else {
    store = createMemoryStore();
  }
  return store;
}
