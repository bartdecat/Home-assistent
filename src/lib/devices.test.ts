import { describe, expect, it } from "vitest";
import {
  addDevice,
  DEVICES_VERSION,
  devicesKey,
  listDevices,
  parseDeviceInput,
  removeDevice,
} from "@/lib/devices";
import { createMemoryStore } from "@/lib/storage/memory-store";

const newStore = () => createMemoryStore(new Map());

describe("parseDeviceInput", () => {
  it("aanvaardt een geldige invoer en knipt spaties weg", () => {
    expect(parseDeviceInput("  Warmtepomp  ", "heat-pump")).toEqual({
      ok: true,
      name: "Warmtepomp",
      kind: "heat-pump",
    });
  });
  it("weigert een lege naam, te lange naam of onbekende soort", () => {
    expect(parseDeviceInput("   ", "heat-pump").ok).toBe(false);
    expect(parseDeviceInput("x".repeat(61), "heat-pump").ok).toBe(false);
    expect(parseDeviceInput("Ding", "broodrooster").ok).toBe(false);
    expect(parseDeviceInput(null, null).ok).toBe(false);
  });
});

describe("toestellen bewaren", () => {
  it("bewaart en leest terug", async () => {
    const store = newStore();
    await addDevice(store, "a@b.c", { name: "Living", kind: "heat-pump" });
    await addDevice(store, "a@b.c", { name: "Meter", kind: "p1-meter" });
    const devices = await listDevices(store, "a@b.c");
    expect(devices.map((d) => d.name)).toEqual(["Living", "Meter"]);
  });

  it("bewaart met versienummer", async () => {
    const store = newStore();
    await addDevice(store, "a@b.c", { name: "Living", kind: "heat-pump" });
    const raw = await store.get<{ version: number }>(devicesKey("a@b.c"));
    expect(raw?.version).toBe(DEVICES_VERSION);
  });

  it("houdt gebruikers gescheiden, ongeacht hoofdletters in het e-mailadres", async () => {
    const store = newStore();
    await addDevice(store, "A@b.c", { name: "Living", kind: "heat-pump" });
    expect(await listDevices(store, "a@B.c")).toHaveLength(1);
    expect(await listDevices(store, "ander@b.c")).toEqual([]);
  });

  it("verwijdert een toestel", async () => {
    const store = newStore();
    const device = await addDevice(store, "a@b.c", { name: "Living", kind: "heat-pump" });
    await removeDevice(store, "a@b.c", device.id);
    expect(await listDevices(store, "a@b.c")).toEqual([]);
  });
});
