import { decrypt, encrypt } from "@/lib/crypto";
import type { KeyValueStore } from "@/lib/storage/types";
import { migrate, type Versioned } from "@/lib/storage/versioned";
import {
  DAIKIN_API_URL,
  DaikinAuthError,
  needsRefresh,
  parseTokenResponse,
  requestTokens,
  type DaikinClientConfig,
  type DaikinTokens,
} from "./oauth";
import { applyCommand, buildCommand, parseUnits, type ClimateUnit, type UnitAction } from "./units";

/**
 * Daikin laat ongeveer 200 opvragingen per dag toe. Daarom bewaren we de
 * laatst opgehaalde toestand 10 minuten en vragen we pas daarna opnieuw op
 * (max. 144 per dag, de rest blijft over voor opdrachten).
 */
export const CACHE_MS = 10 * 60 * 1000;

/** "Vernieuwen" mag ten vroegste een minuut na de vorige keer echt opnieuw ophalen. */
export const MIN_REFRESH_MS = 60 * 1000;

export const TOKENS_KEY = "daikin:tokens";
export const UNITS_KEY = "daikin:units";
const TOKENS_VERSION = 1;
const UNITS_VERSION = 1;

type StoredTokens = { sealed: string };
type StoredUnits = { fetchedAt: number; units: ClimateUnit[] };

export type UnitsResult = {
  units: ClimateUnit[];
  fetchedAt: number | null;
  /** Foutmelding als het ophalen mislukte; dan tonen we de laatst bekende toestand. */
  error?: string;
};

export class DaikinRateLimitError extends Error {}

export type DaikinDeps = {
  store: KeyValueStore;
  secret: string;
  config: DaikinClientConfig;
  fetchFn?: typeof fetch;
  now?: () => number;
};

export function createDaikinService({ store, secret, config, fetchFn = fetch, now = Date.now }: DaikinDeps) {
  async function loadTokens(): Promise<DaikinTokens | null> {
    const stored = await store.get<unknown>(TOKENS_KEY);
    if (stored === null) return null;
    const { sealed } = migrate<StoredTokens>(stored, TOKENS_VERSION, {});
    return JSON.parse(decrypt(sealed, secret)) as DaikinTokens;
  }

  async function saveTokens(tokens: DaikinTokens): Promise<void> {
    const value: Versioned<StoredTokens> = {
      version: TOKENS_VERSION,
      data: { sealed: encrypt(JSON.stringify(tokens), secret) },
    };
    await store.set(TOKENS_KEY, value);
  }

  async function loadUnits(): Promise<StoredUnits | null> {
    const stored = await store.get<unknown>(UNITS_KEY);
    return stored === null ? null : migrate<StoredUnits>(stored, UNITS_VERSION, {});
  }

  async function saveUnits(data: StoredUnits): Promise<void> {
    const value: Versioned<StoredUnits> = { version: UNITS_VERSION, data };
    await store.set(UNITS_KEY, value);
  }

  async function accessToken(): Promise<string> {
    let tokens = await loadTokens();
    if (!tokens) throw new DaikinAuthError("Daikin is niet gekoppeld.");
    if (needsRefresh(tokens, now())) {
      const body = await requestTokens(
        { grant_type: "refresh_token", refresh_token: tokens.refreshToken },
        config,
        fetchFn,
      );
      tokens = parseTokenResponse(body, now(), tokens.refreshToken);
      await saveTokens(tokens);
    }
    return tokens.accessToken;
  }

  async function api(method: "GET" | "PATCH", path: string, body?: unknown): Promise<unknown> {
    const response = await fetchFn(`${DAIKIN_API_URL}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${await accessToken()}`,
        "Content-Type": "application/json",
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(15_000),
    });
    if (response.status === 401 || response.status === 403) {
      throw new DaikinAuthError("Daikin aanvaardt de koppeling niet meer. Koppel opnieuw.");
    }
    if (response.status === 429) {
      throw new DaikinRateLimitError("Daikin-limiet bereikt. Probeer het later opnieuw.");
    }
    if (!response.ok) throw new Error(`Daikin gaf een fout (HTTP ${response.status}).`);
    if (response.status === 204) return null;
    const text = await response.text();
    return text ? JSON.parse(text) : null;
  }

  return {
    async isConnected(): Promise<boolean> {
      return (await store.get(TOKENS_KEY)) !== null;
    },

    /** Na de login bij Daikin: ruil de code in voor sleutels en bewaar ze. */
    async connect(code: string): Promise<void> {
      const body = await requestTokens(
        { grant_type: "authorization_code", code, redirect_uri: config.redirectUri },
        config,
        fetchFn,
      );
      await saveTokens(parseTokenResponse(body, now()));
      await store.delete(UNITS_KEY);
    },

    async disconnect(): Promise<void> {
      await store.delete(TOKENS_KEY);
      await store.delete(UNITS_KEY);
    },

    /** Geeft de toestellen; haalt ze alleen opnieuw op bij Daikin als de kopie ouder is dan 10 minuten. */
    async getUnits({ force = false }: { force?: boolean } = {}): Promise<UnitsResult> {
      const cached = await loadUnits();
      const age = cached ? now() - cached.fetchedAt : Infinity;
      if (age < (force ? MIN_REFRESH_MS : CACHE_MS)) {
        return { units: cached!.units, fetchedAt: cached!.fetchedAt };
      }
      try {
        const units = parseUnits(await api("GET", "/v1/gateway-devices"));
        const fresh = { fetchedAt: now(), units };
        await saveUnits(fresh);
        return fresh;
      } catch (err) {
        return {
          units: cached?.units ?? [],
          fetchedAt: cached?.fetchedAt ?? null,
          error: err instanceof Error ? err.message : "Onbekende fout bij Daikin.",
        };
      }
    },

    /** Stuurt een opdracht naar één toestel en past onze kopie aan. */
    async sendAction(gatewayId: string, managementPointId: string, action: UnitAction): Promise<{ error?: string }> {
      const cached = await loadUnits();
      const unit = cached?.units.find((u) => u.gatewayId === gatewayId && u.managementPointId === managementPointId);
      if (!cached || !unit) return { error: "Toestel niet gevonden. Vernieuw de pagina." };

      const built = buildCommand(unit, action);
      if (!built.ok) return { error: built.error };
      const { command } = built;
      try {
        await api(
          "PATCH",
          `/v1/gateway-devices/${encodeURIComponent(gatewayId)}/management-points/${encodeURIComponent(
            managementPointId,
          )}/characteristics/${command.characteristic}`,
          command.path ? { value: command.value, path: command.path } : { value: command.value },
        );
      } catch (err) {
        return { error: err instanceof Error ? err.message : "Onbekende fout bij Daikin." };
      }
      await saveUnits({
        ...cached,
        units: cached.units.map((u) => (u === unit ? applyCommand(u, command) : u)),
      });
      return {};
    },
  };
}

export type DaikinService = ReturnType<typeof createDaikinService>;
