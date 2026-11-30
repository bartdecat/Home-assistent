/** Eenvoudige sleutel-waarde-opslag. Waarden worden als JSON bewaard. */
export interface KeyValueStore {
  get<T>(key: string): Promise<T | null>;
  set<T>(key: string, value: T): Promise<void>;
  delete(key: string): Promise<void>;
  /** Bewaar alleen als de sleutel nog niet bestaat; geeft true als er bewaard werd. Verloopt na ttlSeconds. */
  setIfAbsent<T>(key: string, value: T, ttlSeconds: number): Promise<boolean>;
}
