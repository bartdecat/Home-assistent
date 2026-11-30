import type { KeyValueStore } from "@/lib/storage/types";
import { migrate, type Migrations, type Versioned } from "@/lib/storage/versioned";

export const DEVICE_KINDS = {
  "heat-pump": "Warmtepomp",
  "p1-meter": "P1-meter",
} as const;

export type DeviceKind = keyof typeof DEVICE_KINDS;

export type Device = {
  id: string;
  name: string;
  kind: DeviceKind;
  createdAt: string;
};

/** Huidige versie van de toestellenlijst. Verhoog bij een vormwijziging en voeg een migratie toe. */
export const DEVICES_VERSION = 1;

/** Versie 0 = een lijst zonder versienummer (bestond nooit echt; voorbeeld van hoe migraties werken). */
export const deviceMigrations: Migrations = {
  0: (old) => (Array.isArray(old) ? old : []),
};

export const MAX_NAME_LENGTH = 60;

/** Controleert wat de gebruiker invulde. Geeft een foutmelding of de schone waarden terug. */
export function parseDeviceInput(
  name: unknown,
  kind: unknown,
): { ok: true; name: string; kind: DeviceKind } | { ok: false; error: string } {
  const cleanName = typeof name === "string" ? name.trim() : "";
  if (!cleanName) return { ok: false, error: "Geef een naam op." };
  if (cleanName.length > MAX_NAME_LENGTH) {
    return { ok: false, error: `De naam mag maximaal ${MAX_NAME_LENGTH} tekens lang zijn.` };
  }
  if (typeof kind !== "string" || !(kind in DEVICE_KINDS)) {
    return { ok: false, error: "Kies een soort toestel." };
  }
  return { ok: true, name: cleanName, kind: kind as DeviceKind };
}

/** Sleutel per gebruiker. We gebruiken het e-mailadres: in stateless modus is dat stabiel, het user-id niet. */
export function devicesKey(email: string): string {
  return `user:${email.trim().toLowerCase()}:devices`;
}

export async function listDevices(store: KeyValueStore, email: string): Promise<Device[]> {
  const stored = await store.get<unknown>(devicesKey(email));
  if (stored === null) return [];
  return migrate<Device[]>(stored, DEVICES_VERSION, deviceMigrations);
}

async function saveDevices(store: KeyValueStore, email: string, devices: Device[]): Promise<void> {
  const value: Versioned<Device[]> = { version: DEVICES_VERSION, data: devices };
  await store.set(devicesKey(email), value);
}

export async function addDevice(
  store: KeyValueStore,
  email: string,
  input: { name: string; kind: DeviceKind },
  now: Date = new Date(),
): Promise<Device> {
  const devices = await listDevices(store, email);
  const device: Device = {
    id: crypto.randomUUID(),
    name: input.name,
    kind: input.kind,
    createdAt: now.toISOString(),
  };
  await saveDevices(store, email, [...devices, device]);
  return device;
}

export async function removeDevice(store: KeyValueStore, email: string, id: string): Promise<void> {
  const devices = await listDevices(store, email);
  await saveDevices(
    store,
    email,
    devices.filter((d) => d.id !== id),
  );
}
