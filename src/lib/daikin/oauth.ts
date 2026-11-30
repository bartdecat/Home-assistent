/**
 * De OAuth-login bij Daikin (via het Daikin-ontwikkelaarsportaal).
 * Stap 1: we sturen je naar Daikin (authorizeUrl).
 * Stap 2: Daikin stuurt je terug met een "code"; die ruilen we in voor sleutels (tokens).
 * Stap 3: een toegangssleutel is maar even geldig; met de "refresh token" vragen we een nieuwe.
 */
export const DAIKIN_AUTHORIZE_URL = "https://idp.onecta.daikineurope.com/v1/oidc/authorize";
export const DAIKIN_TOKEN_URL = "https://idp.onecta.daikineurope.com/v1/oidc/token";
export const DAIKIN_API_URL = "https://api.onecta.daikineurope.com";
/** Cookie dat de "state" van de Daikin-login onthoudt (tegen vervalste terugkeer). */
export const STATE_COOKIE = "daikin_oauth_state";
export const DAIKIN_SCOPES = "openid onecta:basic.integration offline_access";

export type DaikinTokens = { accessToken: string; refreshToken: string; expiresAt: number };

export type DaikinClientConfig = { clientId: string; clientSecret: string; redirectUri: string };

export function authorizeUrl(config: DaikinClientConfig, state: string): string {
  const url = new URL(DAIKIN_AUTHORIZE_URL);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("client_id", config.clientId);
  url.searchParams.set("redirect_uri", config.redirectUri);
  url.searchParams.set("scope", DAIKIN_SCOPES);
  url.searchParams.set("state", state);
  return url.toString();
}

/** Zet het antwoord van Daikin om naar onze vorm. `now` in milliseconden. */
export function parseTokenResponse(body: unknown, now: number, previousRefreshToken?: string): DaikinTokens {
  const b = (typeof body === "object" && body !== null ? body : {}) as Record<string, unknown>;
  const accessToken = b.access_token;
  // Daikin geeft soms geen nieuwe refresh token mee; dan blijft de oude geldig.
  const refreshToken = typeof b.refresh_token === "string" ? b.refresh_token : previousRefreshToken;
  const expiresIn = typeof b.expires_in === "number" ? b.expires_in : 3600;
  if (typeof accessToken !== "string" || !refreshToken) {
    throw new Error("Daikin gaf geen geldige sleutels terug.");
  }
  return { accessToken, refreshToken, expiresAt: now + expiresIn * 1000 };
}

/** Een minuut marge, zodat een sleutel niet halverwege een opdracht verloopt. */
export function needsRefresh(tokens: DaikinTokens, now: number): boolean {
  return tokens.expiresAt - 60_000 <= now;
}

export async function requestTokens(
  params: Record<string, string>,
  config: DaikinClientConfig,
  fetchFn: typeof fetch = fetch,
): Promise<unknown> {
  const response = await fetchFn(DAIKIN_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      ...params,
      client_id: config.clientId,
      client_secret: config.clientSecret,
    }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) {
    throw new DaikinAuthError(`Daikin weigerde de login (HTTP ${response.status}).`);
  }
  return response.json();
}

export class DaikinAuthError extends Error {}
