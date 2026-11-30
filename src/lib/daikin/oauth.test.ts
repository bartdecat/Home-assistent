import { describe, expect, it } from "vitest";
import { daikinConfig } from "@/lib/config";
import { authorizeUrl, needsRefresh, parseTokenResponse } from "./oauth";

const config = { clientId: "cid", clientSecret: "cs", redirectUri: "https://app.example/api/daikin/callback" };

describe("Daikin-login", () => {
  it("bouwt de login-URL met de juiste gegevens", () => {
    const url = new URL(authorizeUrl(config, "st"));
    expect(url.origin + url.pathname).toBe("https://idp.onecta.daikineurope.com/v1/oidc/authorize");
    expect(Object.fromEntries(url.searchParams)).toEqual({
      response_type: "code",
      client_id: "cid",
      redirect_uri: config.redirectUri,
      scope: "openid onecta:basic.integration offline_access",
      state: "st",
    });
  });

  it("leest sleutels en berekent wanneer ze verlopen", () => {
    const t = parseTokenResponse({ access_token: "a", refresh_token: "r", expires_in: 3600 }, 1000);
    expect(t).toEqual({ accessToken: "a", refreshToken: "r", expiresAt: 1000 + 3_600_000 });
    expect(needsRefresh(t, 1000)).toBe(false);
    expect(needsRefresh(t, 1000 + 3_550_000)).toBe(true);
  });

  it("houdt de oude refresh token als Daikin geen nieuwe geeft", () => {
    expect(parseTokenResponse({ access_token: "a" }, 0, "oud").refreshToken).toBe("oud");
    expect(() => parseTokenResponse({ access_token: "a" }, 0)).toThrow();
    expect(() => parseTokenResponse({}, 0, "oud")).toThrow();
  });

  it("is alleen ingesteld met client-id en -geheim", () => {
    expect(daikinConfig({})).toBeNull();
    expect(
      daikinConfig({ DAIKIN_CLIENT_ID: "a", DAIKIN_CLIENT_SECRET: "b", BETTER_AUTH_URL: "https://x.app/" }),
    ).toEqual({ clientId: "a", clientSecret: "b", redirectUri: "https://x.app/api/daikin/callback" });
  });
});
