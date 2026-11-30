import { describe, expect, it } from "vitest";
import { createMemoryStore } from "@/lib/storage/memory-store";
import type { P1Reading } from "./reading";
import { LATEST_KEY, loadOverview, P1_VERSION, saveReading } from "./store";

const at = (iso: string, importKwh: number): P1Reading => ({
  measuredAt: Date.parse(iso),
  powerW: 400,
  phasesW: [400],
  importKwh,
  exportKwh: 0,
  averagePowerW: null,
  monthlyPeakW: null,
});

describe("P1-metingen bewaren", () => {
  it("bewaart de nieuwste meting met versienummer en berekent vandaag", async () => {
    const store = createMemoryStore(new Map());
    await saveReading(store, at("2026-11-30T06:00:00Z", 1000));
    await saveReading(store, at("2026-11-30T12:00:00Z", 1004.5));
    expect((await store.get<{ version: number }>(LATEST_KEY))?.version).toBe(P1_VERSION);

    const overview = await loadOverview(store, Date.parse("2026-11-30T12:00:30Z"));
    expect(overview.latest?.importKwh).toBe(1004.5);
    expect(overview.today).toEqual({ importKwh: 4.5, exportKwh: 0 });
    expect(overview.stale).toBe(false);
  });

  it("begint een nieuwe dag bij de eerste meting na middernacht", async () => {
    const store = createMemoryStore(new Map());
    await saveReading(store, at("2026-11-30T20:00:00Z", 1000));
    await saveReading(store, at("2026-11-30T23:10:00Z", 1003)); // 00:10 in België
    await saveReading(store, at("2026-12-01T08:00:00Z", 1006));
    const overview = await loadOverview(store, Date.parse("2026-12-01T08:00:10Z"));
    expect(overview.today).toEqual({ importKwh: 3, exportKwh: 0 });
  });

  it("geeft een lege toestand zonder metingen", async () => {
    expect(await loadOverview(createMemoryStore(new Map()))).toEqual({ latest: null, today: null, stale: false });
  });
});
