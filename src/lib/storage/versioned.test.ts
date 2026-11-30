import { describe, expect, it } from "vitest";
import { migrate, type Migrations } from "@/lib/storage/versioned";

// Voorbeeld: v0 was een kale tekst, v1 een object, v2 kreeg een extra veld.
const migrations: Migrations = {
  0: (old) => ({ name: old as string }),
  1: (old) => ({ ...(old as { name: string }), active: true }),
};

describe("migrate", () => {
  it("laat gegevens van de huidige versie ongemoeid", () => {
    expect(migrate({ version: 2, data: { name: "a", active: false } }, 2, migrations)).toEqual({
      name: "a",
      active: false,
    });
  });
  it("zet oude gegevens stap voor stap om", () => {
    expect(migrate({ version: 1, data: { name: "a" } }, 2, migrations)).toEqual({ name: "a", active: true });
  });
  it("behandelt gegevens zonder versie als versie 0", () => {
    expect(migrate("a", 2, migrations)).toEqual({ name: "a", active: true });
  });
  it("faalt als een migratie ontbreekt", () => {
    expect(() => migrate({ version: 0, data: "a" }, 3, migrations)).toThrow(/versie 2 naar 3/);
  });
  it("faalt bij gegevens van een nieuwere versie", () => {
    expect(() => migrate({ version: 5, data: {} }, 2, migrations)).toThrow(/nieuwer/);
  });
});
