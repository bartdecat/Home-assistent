/**
 * Metingen van de HomeWizard P1-meter. De brug op de Raspberry Pi stuurt het
 * antwoord van http://<P1>/api/v1/data door; hier zetten we dat om naar onze
 * eigen vorm en controleren we het.
 *
 * Teken van vermogen: positief = je neemt af van het net, negatief = je
 * injecteert (bv. zonnepanelen).
 */
export type P1Reading = {
  /** Tijdstip waarop de brug de meter uitlas (ms sinds 1970). */
  measuredAt: number;
  powerW: number;
  /** Vermogen per fase, als de meter dat geeft (3 fasen of 1). */
  phasesW: number[];
  importKwh: number;
  exportKwh: number;
  /** Kwartiergemiddelde dat nu loopt (capaciteitstarief). */
  averagePowerW: number | null;
  /** Hoogste kwartierpiek van deze maand (capaciteitstarief). */
  monthlyPeakW: number | null;
};

function num(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

/** Som van de tarieven als het totaal ontbreekt (oudere firmware). */
function total(data: Record<string, unknown>, prefix: "import" | "export"): number | null {
  const direct = num(data[`total_power_${prefix}_kwh`]);
  if (direct !== null) return direct;
  const parts = [1, 2, 3, 4].map((t) => num(data[`total_power_${prefix}_t${t}_kwh`])).filter((v) => v !== null);
  return parts.length ? parts.reduce((a, b) => a + b, 0) : null;
}

const MAX_CLOCK_SKEW_MS = 5 * 60 * 1000;

export function parseP1Payload(
  payload: unknown,
  now: number,
): { ok: true; reading: P1Reading } | { ok: false; error: string } {
  if (typeof payload !== "object" || payload === null) return { ok: false, error: "Geen JSON-object." };
  const p = payload as Record<string, unknown>;
  const data = p.data;
  if (typeof data !== "object" || data === null) return { ok: false, error: "Veld 'data' ontbreekt." };
  const d = data as Record<string, unknown>;

  const powerW = num(d.active_power_w);
  const importKwh = total(d, "import");
  if (powerW === null || importKwh === null) {
    return { ok: false, error: "Geen geldige P1-meting (active_power_w of total_power_import_kwh ontbreekt)." };
  }

  // Tijd van de brug gebruiken, tenzij die onzin is (klok van de Pi verkeerd).
  const sent = num(p.measuredAt);
  const measuredAt = sent !== null && Math.abs(sent - now) < MAX_CLOCK_SKEW_MS ? sent : now;

  return {
    ok: true,
    reading: {
      measuredAt,
      powerW,
      phasesW: ["l1", "l2", "l3"].map((l) => num(d[`active_power_${l}_w`])).filter((v) => v !== null),
      importKwh,
      exportKwh: total(d, "export") ?? 0,
      averagePowerW: num(d.active_power_average_w),
      monthlyPeakW: num(d.montly_power_peak_w), // sic: HomeWizard schrijft "montly"
    },
  };
}

/** Datum (JJJJ-MM-DD) in Belgische tijd, om "vandaag" te bepalen. */
export function brusselsDate(ms: number): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Brussels" }).format(new Date(ms));
}

export type P1Today = { importKwh: number; exportKwh: number };

/** Verbruik vandaag = meterstand nu − meterstand bij de eerste meting van vandaag. */
export function todayTotals(latest: P1Reading, dayStart: P1Reading | null): P1Today | null {
  if (!dayStart) return null;
  const round = (n: number) => Math.round(Math.max(0, n) * 1000) / 1000;
  return {
    importKwh: round(latest.importKwh - dayStart.importKwh),
    exportKwh: round(latest.exportKwh - dayStart.exportKwh),
  };
}

/** Na 2 minuten zonder nieuwe meting is er waarschijnlijk iets mis met de brug. */
export const STALE_AFTER_MS = 2 * 60 * 1000;

export function isStale(reading: P1Reading, now: number): boolean {
  return now - reading.measuredAt > STALE_AFTER_MS;
}
