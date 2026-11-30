import { timingSafeEqual } from "node:crypto";

/**
 * Alle instellingen uit omgevingsvariabelen op één plek.
 * De functies krijgen `env` mee, zodat we ze makkelijk kunnen testen.
 */
type Env = Record<string, string | undefined>;

export function isProduction(env: Env = process.env): boolean {
  return env.NODE_ENV === "production";
}

export function googleConfigured(env: Env = process.env): boolean {
  return Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
}

/** De test-login bestaat alleen lokaal en alleen zonder Google-sleutels. */
export function devLoginEnabled(env: Env = process.env): boolean {
  return !isProduction(env) && !googleConfigured(env);
}

/** Lijst van e-mailadressen die mogen inloggen (komma-gescheiden in ALLOWED_EMAILS). */
export function allowedEmails(env: Env = process.env): string[] {
  return (env.ALLOWED_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

/**
 * Mag dit e-mailadres de app gebruiken?
 * Is ALLOWED_EMAILS leeg, dan mag lokaal iedereen en in productie niemand.
 * Zo staat je huis nooit per ongeluk open voor elk Google-account.
 */
export function isEmailAllowed(email: string, env: Env = process.env): boolean {
  const list = allowedEmails(env);
  if (list.length === 0) return !isProduction(env);
  return list.includes(email.trim().toLowerCase());
}

const DEV_SECRET = "lokaal-ontwikkel-geheim-niet-gebruiken-in-productie";

/** Geheim om cookies te versleutelen. In productie is BETTER_AUTH_SECRET verplicht. */
export function authSecret(env: Env = process.env): string {
  const secret = env.BETTER_AUTH_SECRET;
  if (secret) return secret;
  if (isProduction(env)) {
    throw new Error("BETTER_AUTH_SECRET ontbreekt. Zet deze in de omgevingsvariabelen.");
  }
  return DEV_SECRET;
}

/** Daikin-koppeling: nodig zijn een client-id en -geheim van het Daikin-ontwikkelaarsportaal. */
export function daikinConfig(env: Env = process.env) {
  const clientId = env.DAIKIN_CLIENT_ID;
  const clientSecret = env.DAIKIN_CLIENT_SECRET;
  if (!clientId || !clientSecret) return null;
  const base = (env.BETTER_AUTH_URL ?? "http://localhost:3000").replace(/\/+$/, "");
  return { clientId, clientSecret, redirectUri: `${base}/api/daikin/callback` };
}

/**
 * Klopt de sleutel die de P1-brug meestuurt? Zonder P1_BRIDGE_TOKEN is de
 * ontvanger uit. Vergelijken in constante tijd, zodat raden niet helpt.
 */
export function isValidBridgeToken(authorization: string | null, env: Env = process.env): boolean {
  const expected = env.P1_BRIDGE_TOKEN;
  if (!expected || expected.length < 16 || !authorization?.startsWith("Bearer ")) return false;
  const given = authorization.slice("Bearer ".length);
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}
