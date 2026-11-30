import { Redis } from "@upstash/redis";
import type { KeyValueStore } from "./types";

/**
 * Opslag in Upstash Redis. @upstash/redis zet waarden zelf om van en naar JSON.
 * Gebruik dit alleen via getStore(), dat het voorvoegsel toevoegt. De databank
 * is gedeeld met een andere app: gebruik hier NOOIT FLUSHDB/FLUSHALL, en
 * KEYS/SCAN alleen met het voorvoegsel "home-assistent:*".
 */
export function createRedisStore(url: string, token: string): KeyValueStore {
  const redis = new Redis({ url, token });
  return {
    async get<T>(key: string) {
      return (await redis.get<T>(key)) ?? null;
    },
    async set<T>(key: string, value: T) {
      await redis.set(key, value);
    },
    async delete(key: string) {
      await redis.del(key);
    },
    async setIfAbsent<T>(key: string, value: T, ttlSeconds: number) {
      return (await redis.set(key, value, { nx: true, ex: ttlSeconds })) === "OK";
    },
  };
}
