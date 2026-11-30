import { describe, expect, it } from "vitest";
import { signDevCookie, verifyDevCookie } from "@/lib/dev-session";

describe("test-login cookie", () => {
  it("leest een geldig cookie terug", () => {
    expect(verifyDevCookie(signDevCookie("test@localhost", "geheim"), "geheim")).toBe("test@localhost");
  });
  it("weigert een aangepast cookie", () => {
    const cookie = signDevCookie("test@localhost", "geheim");
    const [, sig] = cookie.split(".");
    const forged = `${Buffer.from("baas@example.com").toString("base64url")}.${sig}`;
    expect(verifyDevCookie(forged, "geheim")).toBeNull();
  });
  it("weigert een cookie met een ander geheim", () => {
    expect(verifyDevCookie(signDevCookie("a@b.c", "geheim"), "ander")).toBeNull();
  });
  it("weigert lege of rare waarden", () => {
    expect(verifyDevCookie(undefined, "geheim")).toBeNull();
    expect(verifyDevCookie("onzin", "geheim")).toBeNull();
  });
});
