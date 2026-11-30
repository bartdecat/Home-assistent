import { describe, expect, it } from "vitest";
import { decrypt, encrypt } from "@/lib/crypto";

describe("versleuteling", () => {
  it("ontsleutelt wat versleuteld werd", () => {
    expect(decrypt(encrypt("geheime sleutel", "s1"), "s1")).toBe("geheime sleutel");
  });
  it("geeft telkens een andere uitkomst (geen patronen te zien)", () => {
    expect(encrypt("x", "s1")).not.toBe(encrypt("x", "s1"));
  });
  it("faalt met een ander geheim of aangepaste gegevens", () => {
    const sealed = encrypt("x", "s1");
    expect(() => decrypt(sealed, "s2")).toThrow();
    const [iv, tag] = sealed.split(".");
    expect(() => decrypt(`${iv}.${tag}.AAAA`, "s1")).toThrow();
  });
});
