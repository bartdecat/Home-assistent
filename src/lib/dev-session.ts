import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Cookie voor de lokale test-login. Ondertekend met het geheim, zodat je de
 * waarde niet zomaar kunt aanpassen. Wordt alleen gebruikt als devLoginEnabled().
 */
export const DEV_COOKIE = "ha_dev_user";
export const DEV_USER = { name: "Testgebruiker", email: "test@localhost" };

export function signDevCookie(email: string, secret: string): string {
  const value = Buffer.from(email).toString("base64url");
  return `${value}.${hmac(value, secret)}`;
}

export function verifyDevCookie(cookie: string | undefined, secret: string): string | null {
  if (!cookie) return null;
  const [value, sig] = cookie.split(".");
  if (!value || !sig) return null;
  const expected = Buffer.from(hmac(value, secret));
  const given = Buffer.from(sig);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  return Buffer.from(value, "base64url").toString();
}

function hmac(value: string, secret: string): string {
  return createHmac("sha256", secret).update(value).digest("base64url");
}
