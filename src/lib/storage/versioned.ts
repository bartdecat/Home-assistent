/**
 * Bewaarde gegevens krijgen altijd een versienummer: { version, data }.
 * Verandert de vorm van de gegevens, dan verhoog je de versie en voeg je een
 * migratie toe die de vorige versie omzet naar de nieuwe.
 */
export type Versioned<T> = { version: number; data: T };

/** migrations[n] zet gegevens van versie n om naar versie n + 1. */
export type Migrations = Record<number, (old: unknown) => unknown>;

/**
 * Zet bewaarde gegevens om naar de huidige versie.
 * Gegevens zonder versienummer tellen als versie 0.
 */
export function migrate<T>(stored: unknown, currentVersion: number, migrations: Migrations): T {
  let version = 0;
  let data: unknown = stored;
  if (isVersioned(stored)) {
    version = stored.version;
    data = stored.data;
  }
  if (version > currentVersion) {
    throw new Error(`Gegevens hebben versie ${version}, nieuwer dan deze app (${currentVersion}).`);
  }
  while (version < currentVersion) {
    const step = migrations[version];
    if (!step) throw new Error(`Geen migratie van versie ${version} naar ${version + 1}.`);
    data = step(data);
    version++;
  }
  return data as T;
}

function isVersioned(value: unknown): value is Versioned<unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    "version" in value &&
    typeof (value as { version: unknown }).version === "number" &&
    "data" in value
  );
}
