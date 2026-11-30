import { describe, expect, it } from "vitest";
import { authSecret, devLoginEnabled, isEmailAllowed } from "@/lib/config";

const dev = { NODE_ENV: "development" };
const prod = { NODE_ENV: "production" };
const google = { GOOGLE_CLIENT_ID: "id", GOOGLE_CLIENT_SECRET: "secret" };

describe("test-login", () => {
  it("is aan lokaal zonder Google-sleutels", () => {
    expect(devLoginEnabled(dev)).toBe(true);
  });
  it("is uit zodra Google-sleutels bestaan", () => {
    expect(devLoginEnabled({ ...dev, ...google })).toBe(false);
  });
  it("bestaat nooit in productie", () => {
    expect(devLoginEnabled(prod)).toBe(false);
    expect(devLoginEnabled({ ...prod, ...google })).toBe(false);
  });
});

describe("toegelaten e-mailadressen", () => {
  it("laat alleen adressen uit de lijst toe, ongeacht hoofdletters", () => {
    const env = { ...prod, ALLOWED_EMAILS: " Bart@Example.com , ander@example.com" };
    expect(isEmailAllowed("bart@example.com", env)).toBe(true);
    expect(isEmailAllowed("ANDER@example.com", env)).toBe(true);
    expect(isEmailAllowed("vreemde@example.com", env)).toBe(false);
  });
  it("laat in productie niemand toe als de lijst leeg is", () => {
    expect(isEmailAllowed("bart@example.com", prod)).toBe(false);
  });
  it("laat lokaal iedereen toe als de lijst leeg is", () => {
    expect(isEmailAllowed("test@localhost", dev)).toBe(true);
  });
});

describe("geheim", () => {
  it("is verplicht in productie", () => {
    expect(() => authSecret(prod)).toThrow(/BETTER_AUTH_SECRET/);
  });
  it("gebruikt lokaal een vervangwaarde", () => {
    expect(authSecret(dev)).toBeTruthy();
    expect(authSecret({ ...prod, BETTER_AUTH_SECRET: "x" })).toBe("x");
  });
});
