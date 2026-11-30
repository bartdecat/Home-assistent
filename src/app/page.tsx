import { Suspense } from "react";
import { removeDeviceAction, signOutAction } from "@/app/actions";
import { AddDeviceForm } from "@/components/add-device-form";
import { DaikinSection } from "@/components/daikin-section";
import { P1Section } from "@/components/p1-section";
import { DEVICE_KINDS, listDevices } from "@/lib/devices";
import { requireUser } from "@/lib/session";
import { getStore } from "@/lib/storage/store";

export default function HomePage({ searchParams }: PageProps<"/">) {
  return (
    <main className="container">
      {/* De login lezen gebeurt per bezoek, dus achter een Suspense-grens. */}
      <Suspense fallback={<p className="muted">Laden…</p>}>
        <Dashboard searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Dashboard({ searchParams }: Pick<PageProps<"/">, "searchParams">) {
  const user = await requireUser();
  const { daikin } = await searchParams;
  const devices = await listDevices(getStore(), user.email);

  return (
    <>
      <header className="header">
        <div>
          <h1>Home assistent</h1>
          <p className="muted">Hallo {user.name}</p>
        </div>
        <form action={signOutAction}>
          <button className="button secondary">Afmelden</button>
        </form>
      </header>

      <P1Section />

      <DaikinSection status={typeof daikin === "string" ? daikin : undefined} />

      <section className="card">
        <h2>Mijn toestellen</h2>
        {devices.length === 0 ? (
          <p className="muted">Nog geen toestellen. Voeg je eerste toe.</p>
        ) : (
          <ul className="list">
            {devices.map((device) => (
              <li key={device.id}>
                <div>
                  <strong>{device.name}</strong>
                  <span className="muted"> · {DEVICE_KINDS[device.kind]}</span>
                </div>
                <form action={removeDeviceAction}>
                  <input type="hidden" name="id" value={device.id} />
                  <button className="button secondary small" aria-label={`Verwijder ${device.name}`}>
                    Verwijder
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card">
        <h2>Toestel toevoegen</h2>
        <AddDeviceForm />
      </section>
    </>
  );
}
