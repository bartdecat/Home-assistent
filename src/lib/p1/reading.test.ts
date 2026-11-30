import { describe, expect, it } from "vitest";
import { isValidBridgeToken } from "@/lib/config";
import { brusselsDate, isStale, parseP1Payload, todayTotals, type P1Reading } from "./reading";

const NOW = Date.UTC(2026, 10, 30, 12, 0, 0);

const sample = {
  wifi_ssid: "Thuis",
  active_power_w: -523,
  active_power_l1_w: -523,
  total_power_import_kwh: 1234.567,
  total_power_export_kwh: 432.1,
  active_power_average_w: 312,
  montly_power_peak_w: 4120,
};

describe("parseP1Payload", () => {
  it("zet een HomeWizard-meting om", () => {
    const r = parseP1Payload({ measuredAt: NOW - 1000, data: sample }, NOW);
    expect(r).toEqual({
      ok: true,
      reading: {
        measuredAt: NOW - 1000,
        powerW: -523,
        phasesW: [-523],
        importKwh: 1234.567,
        exportKwh: 432.1,
        averagePowerW: 312,
        monthlyPeakW: 4120,
      },
    });
  });

  it("telt de tarieven op als het totaal ontbreekt", () => {
    const r = parseP1Payload(
      { data: { active_power_w: 10, total_power_import_t1_kwh: 100, total_power_import_t2_kwh: 50.5 } },
      NOW,
    );
    expect(r.ok && r.reading.importKwh).toBe(150.5);
    expect(r.ok && r.reading.exportKwh).toBe(0);
  });

  it("gebruikt de tijd van de server als de klok van de Pi verkeerd staat", () => {
    const r = parseP1Payload({ measuredAt: 0, data: sample }, NOW);
    expect(r.ok && r.reading.measuredAt).toBe(NOW);
  });

  it("weigert onvolledige of foute gegevens", () => {
    expect(parseP1Payload(null, NOW).ok).toBe(false);
    expect(parseP1Payload({ data: {} }, NOW).ok).toBe(false);
    expect(parseP1Payload({ data: { active_power_w: "veel", total_power_import_kwh: 1 } }, NOW).ok).toBe(false);
  });
});

describe("verbruik vandaag", () => {
  const reading = (importKwh: number, exportKwh: number): P1Reading => ({
    measuredAt: NOW,
    powerW: 0,
    phasesW: [],
    importKwh,
    exportKwh,
    averagePowerW: null,
    monthlyPeakW: null,
  });

  it("is het verschil met de eerste meting van de dag", () => {
    expect(todayTotals(reading(1010.25, 503), reading(1000, 500))).toEqual({ importKwh: 10.25, exportKwh: 3 });
    expect(todayTotals(reading(1, 1), null)).toBeNull();
  });

  it("gebruikt de Belgische datum (ook rond middernacht)", () => {
    // 23:30 UTC op 30 november = 00:30 op 1 december in België
    expect(brusselsDate(Date.UTC(2026, 10, 30, 23, 30))).toBe("2026-12-01");
    expect(brusselsDate(Date.UTC(2026, 10, 30, 22, 30))).toBe("2026-11-30");
  });

  it("weet wanneer de brug te lang zweeg", () => {
    expect(isStale(reading(0, 0), NOW + 60_000)).toBe(false);
    expect(isStale(reading(0, 0), NOW + 3 * 60_000)).toBe(true);
  });
});

describe("sleutel van de brug", () => {
  const env = { P1_BRIDGE_TOKEN: "a".repeat(32) };
  it("aanvaardt alleen de juiste sleutel", () => {
    expect(isValidBridgeToken(`Bearer ${"a".repeat(32)}`, env)).toBe(true);
    expect(isValidBridgeToken(`Bearer ${"b".repeat(32)}`, env)).toBe(false);
    expect(isValidBridgeToken("a".repeat(32), env)).toBe(false);
    expect(isValidBridgeToken(null, env)).toBe(false);
  });
  it("staat uit zonder (of met een te korte) sleutel", () => {
    expect(isValidBridgeToken("Bearer ", {})).toBe(false);
    expect(isValidBridgeToken("Bearer kort", { P1_BRIDGE_TOKEN: "kort" })).toBe(false);
  });
});
