import { describe, expect, it } from "vitest";
import { createMemoryStore } from "./memory-store";
import { createPrefixedStore, KEY_PREFIX } from "./prefixed-store";

describe("voorvoegsel voor de gedeelde databank", () => {
  it("is home-assistent:", () => {
    expect(KEY_PREFIX).toBe("home-assistent:");
  });

  it("zet het voorvoegsel voor elke sleutel bij elke bewerking", async () => {
    const map = new Map<string, string>();
    const store = createPrefixedStore(createMemoryStore(map));

    await store.set("p1:latest", { a: 1 });
    await store.setIfAbsent("p1:day:2026-11-30", { b: 2 }, 60);
    expect([...map.keys()].sort()).toEqual(["home-assistent:p1:day:2026-11-30", "home-assistent:p1:latest"]);

    expect(await store.get("p1:latest")).toEqual({ a: 1 });
    await store.delete("p1:latest");
    expect(map.has("home-assistent:p1:latest")).toBe(false);
  });

  it("raakt sleutels van de andere app niet aan", async () => {
    const map = new Map<string, string>([["p1:latest", JSON.stringify("van drankbestelling")]]);
    const store = createPrefixedStore(createMemoryStore(map));

    expect(await store.get("p1:latest")).toBeNull();
    await store.set("p1:latest", "van ons");
    await store.delete("p1:latest");
    expect(map.get("p1:latest")).toBe(JSON.stringify("van drankbestelling"));
  });
});
