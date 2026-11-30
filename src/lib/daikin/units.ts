/**
 * Zet het antwoord van de Daikin Onecta-API om naar een eenvoudige lijst
 * "units" (één per binnenunit) en bouwt de opdrachten om ze aan te sturen.
 * Puur rekenwerk zonder netwerk, zodat we het goed kunnen testen.
 *
 * Vorm van de Daikin-gegevens: een lijst "gateway devices", elk met
 * "managementPoints". Het managementPoint met type "climateControl" is de
 * eigenlijke warmtepomp; elke eigenschap is { value, settable, ... }.
 */

export type Setpoint = { value: number; min: number; max: number; step: number };

export type ClimateUnit = {
  gatewayId: string;
  managementPointId: string;
  name: string;
  online: boolean;
  power: "on" | "off";
  mode: string;
  modes: string[];
  roomTemperature: number | null;
  outdoorTemperature: number | null;
  /** Doeltemperatuur voor de huidige modus; null als die modus er geen heeft (bv. ventileren). */
  setpoint: Setpoint | null;
  /** Doeltemperaturen per modus, zodat we na een moduswissel meteen de juiste tonen. */
  setpoints: Record<string, Setpoint>;
  error: boolean;
};

export const MODE_LABELS: Record<string, string> = {
  auto: "Automatisch",
  heating: "Verwarmen",
  cooling: "Koelen",
  dry: "Drogen",
  fanOnly: "Ventileren",
};

export function modeLabel(mode: string): string {
  return MODE_LABELS[mode] ?? mode;
}

type Json = Record<string, unknown>;

function obj(value: unknown): Json | undefined {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Json) : undefined;
}

/** Leest `.value` van een Daikin-eigenschap. */
function val(characteristic: unknown): unknown {
  return obj(characteristic)?.value;
}

function num(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function parseSetpoint(raw: unknown): Setpoint | null {
  const sp = obj(raw);
  const value = num(sp?.value);
  if (!sp || value === null) return null;
  return {
    value,
    min: num(sp.minValue) ?? value,
    max: num(sp.maxValue) ?? value,
    step: num(sp.stepValue) ?? 0.5,
  };
}

export function parseUnits(gatewayDevices: unknown): ClimateUnit[] {
  if (!Array.isArray(gatewayDevices)) return [];
  const units: ClimateUnit[] = [];
  for (const device of gatewayDevices) {
    const d = obj(device);
    const gatewayId = d?.id;
    const points = d?.managementPoints;
    if (typeof gatewayId !== "string" || !Array.isArray(points)) continue;

    for (const point of points) {
      const mp = obj(point);
      if (!mp || mp.managementPointType !== "climateControl" || typeof mp.embeddedId !== "string") continue;

      const operationMode = obj(mp.operationMode);
      const mode = typeof operationMode?.value === "string" ? operationMode.value : "";
      const modes = Array.isArray(operationMode?.values)
        ? operationMode.values.filter((m): m is string => typeof m === "string")
        : [];

      const sensors = obj(val(mp.sensoryData));
      const setpoints: Record<string, Setpoint> = {};
      const operationModes = obj(obj(val(mp.temperatureControl))?.operationModes) ?? {};
      for (const [m, config] of Object.entries(operationModes)) {
        const sp = parseSetpoint(obj(obj(config)?.setpoints)?.roomTemperature);
        if (sp) setpoints[m] = sp;
      }

      const name = val(mp.name);
      units.push({
        gatewayId,
        managementPointId: mp.embeddedId,
        name: typeof name === "string" && name.trim() ? name.trim() : "Warmtepomp",
        online: val(d?.isCloudConnectionUp) !== false,
        power: val(mp.onOffMode) === "on" ? "on" : "off",
        mode,
        modes,
        roomTemperature: num(val(sensors?.roomTemperature)),
        outdoorTemperature: num(val(sensors?.outdoorTemperature)),
        setpoint: setpoints[mode] ?? null,
        setpoints,
        error: val(mp.isInErrorState) === true,
      });
    }
  }
  return units;
}

/** Wat de gebruiker wil veranderen. */
export type UnitAction =
  | { type: "power"; on: boolean }
  | { type: "mode"; mode: string }
  | { type: "setpoint"; value: number };

/** Leest een knop-opdracht "type:waarde" (bv. "power:on", "mode:heating", "setpoint:21.5"). */
export function parseCommand(command: string): UnitAction | null {
  const i = command.indexOf(":");
  if (i < 0) return null;
  const type = command.slice(0, i);
  const value = command.slice(i + 1);
  switch (type) {
    case "power":
      return value === "on" || value === "off" ? { type: "power", on: value === "on" } : null;
    case "mode":
      return value ? { type: "mode", mode: value } : null;
    case "setpoint": {
      const n = Number(value);
      return value && Number.isFinite(n) ? { type: "setpoint", value: n } : null;
    }
    default:
      return null;
  }
}

/** Eén PATCH-opdracht voor de Daikin-API. */
export type DaikinCommand = { characteristic: string; value: string | number; path?: string };

/** Rond af op de stapgrootte van het toestel en blijf binnen min en max. */
export function clampSetpoint(value: number, sp: Setpoint): number {
  const stepped = Math.round((value - sp.min) / sp.step) * sp.step + sp.min;
  const clamped = Math.min(sp.max, Math.max(sp.min, stepped));
  return Math.round(clamped * 100) / 100;
}

export function buildCommand(
  unit: ClimateUnit,
  action: UnitAction,
): { ok: true; command: DaikinCommand } | { ok: false; error: string } {
  switch (action.type) {
    case "power":
      return { ok: true, command: { characteristic: "onOffMode", value: action.on ? "on" : "off" } };
    case "mode":
      if (!unit.modes.includes(action.mode)) return { ok: false, error: "Deze modus kent het toestel niet." };
      return { ok: true, command: { characteristic: "operationMode", value: action.mode } };
    case "setpoint": {
      if (!unit.setpoint) return { ok: false, error: "In deze modus kun je geen temperatuur kiezen." };
      if (!Number.isFinite(action.value)) return { ok: false, error: "Ongeldige temperatuur." };
      return {
        ok: true,
        command: {
          characteristic: "temperatureControl",
          value: clampSetpoint(action.value, unit.setpoint),
          path: `/operationModes/${unit.mode}/setpoints/roomTemperature`,
        },
      };
    }
  }
}

/**
 * Past een geslaagde opdracht toe op onze bewaarde kopie, zodat we niet
 * meteen opnieuw alles bij Daikin moeten opvragen (dat kost van de daglimiet).
 */
export function applyCommand(unit: ClimateUnit, command: DaikinCommand): ClimateUnit {
  switch (command.characteristic) {
    case "onOffMode":
      return { ...unit, power: command.value === "on" ? "on" : "off" };
    case "operationMode": {
      const mode = String(command.value);
      return { ...unit, mode, setpoint: unit.setpoints[mode] ?? null };
    }
    case "temperatureControl": {
      if (!unit.setpoint || typeof command.value !== "number") return unit;
      const setpoint = { ...unit.setpoint, value: command.value };
      return { ...unit, setpoint, setpoints: { ...unit.setpoints, [unit.mode]: setpoint } };
    }
    default:
      return unit;
  }
}
