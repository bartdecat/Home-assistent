import { describe, expect, it } from "vitest";
import { gatewayDevices } from "./__fixtures__/gateway-devices";
import { applyCommand, buildCommand, clampSetpoint, parseCommand, parseUnits } from "./units";

describe("parseUnits", () => {
  const [living, other] = parseUnits(gatewayDevices);

  it("leest de warmtepompen uit het Daikin-antwoord", () => {
    expect(living).toMatchObject({
      gatewayId: "gw-1",
      managementPointId: "climateControl",
      name: "Living",
      online: true,
      power: "on",
      mode: "heating",
      roomTemperature: 20.5,
      outdoorTemperature: 6,
      setpoint: { value: 21, min: 10, max: 30, step: 0.5 },
      error: false,
    });
    expect(living.modes).toContain("cooling");
  });

  it("geeft verstandige standaardwaarden bij ontbrekende gegevens", () => {
    expect(other).toMatchObject({
      name: "Warmtepomp",
      online: false,
      power: "off",
      roomTemperature: null,
      setpoint: null,
    });
  });

  it("verdraagt onzin zonder te crashen", () => {
    expect(parseUnits(null)).toEqual([]);
    expect(parseUnits([{ id: 1 }, "x", { id: "a", managementPoints: [null] }])).toEqual([]);
  });
});

describe("clampSetpoint", () => {
  const sp = { value: 21, min: 10, max: 30, step: 0.5 };
  it("rondt af op de stap en blijft binnen de grenzen", () => {
    expect(clampSetpoint(21.3, sp)).toBe(21.5);
    expect(clampSetpoint(40, sp)).toBe(30);
    expect(clampSetpoint(2, sp)).toBe(10);
  });
});

describe("parseCommand", () => {
  it("leest geldige opdrachten", () => {
    expect(parseCommand("power:on")).toEqual({ type: "power", on: true });
    expect(parseCommand("mode:cooling")).toEqual({ type: "mode", mode: "cooling" });
    expect(parseCommand("setpoint:21.5")).toEqual({ type: "setpoint", value: 21.5 });
  });
  it("weigert ongeldige opdrachten", () => {
    for (const c of ["", "power", "power:maybe", "setpoint:warm", "setpoint:", "mode:", "reboot:now"]) {
      expect(parseCommand(c)).toBeNull();
    }
  });
});

describe("buildCommand en applyCommand", () => {
  const [living, fanOnly] = parseUnits(gatewayDevices);

  it("zet aan of uit", () => {
    const r = buildCommand(living, { type: "power", on: false });
    expect(r).toEqual({ ok: true, command: { characteristic: "onOffMode", value: "off" } });
    if (r.ok) expect(applyCommand(living, r.command).power).toBe("off");
  });

  it("stuurt de doeltemperatuur voor de huidige modus, binnen de grenzen", () => {
    const r = buildCommand(living, { type: "setpoint", value: 35 });
    expect(r).toEqual({
      ok: true,
      command: {
        characteristic: "temperatureControl",
        value: 30,
        path: "/operationModes/heating/setpoints/roomTemperature",
      },
    });
    if (r.ok) {
      const updated = applyCommand(living, r.command);
      expect(updated.setpoint?.value).toBe(30);
      expect(updated.setpoints.heating.value).toBe(30);
    }
  });

  it("wisselt van modus en toont de doeltemperatuur van die modus", () => {
    const r = buildCommand(living, { type: "mode", mode: "cooling" });
    expect(r.ok).toBe(true);
    if (r.ok) {
      const updated = applyCommand(living, r.command);
      expect(updated.mode).toBe("cooling");
      expect(updated.setpoint?.value).toBe(24);
    }
  });

  it("weigert een onbekende modus of een temperatuur zonder doeltemperatuur", () => {
    expect(buildCommand(living, { type: "mode", mode: "turbo" }).ok).toBe(false);
    expect(buildCommand(fanOnly, { type: "setpoint", value: 21 }).ok).toBe(false);
  });
});
