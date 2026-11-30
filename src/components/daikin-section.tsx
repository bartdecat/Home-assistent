import { connection } from "next/server";
import { daikinDisconnectAction, daikinRefreshAction } from "@/app/daikin-actions";
import { DaikinUnitCard } from "@/components/daikin-unit-card";
import { getDaikin } from "@/lib/daikin";

const MESSAGES: Record<string, { text: string; error?: boolean }> = {
  gekoppeld: { text: "Daikin is gekoppeld." },
  mislukt: { text: "Koppelen met Daikin is mislukt. Probeer opnieuw.", error: true },
  "niet-ingesteld": { text: "Daikin is nog niet ingesteld (DAIKIN_CLIENT_ID ontbreekt).", error: true },
};

export async function DaikinSection({ status }: { status?: string }) {
  const daikin = getDaikin();
  const message = status ? MESSAGES[status] : undefined;

  return (
    <section className="card">
      <div className="section-head">
        <h2>Warmtepompen</h2>
      </div>
      {message && <p className={message.error ? "error" : "success"}>{message.text}</p>}
      {!daikin ? (
        <p className="muted">
          Daikin is nog niet ingesteld. Zet <code>DAIKIN_CLIENT_ID</code> en <code>DAIKIN_CLIENT_SECRET</code> in de
          omgevingsvariabelen (zie README).
        </p>
      ) : !(await daikin.isConnected()) ? (
        <>
          <p className="muted">Koppel je Daikin Onecta-account om je warmtepompen hier te bedienen.</p>
          {/* Een gewone link: de route stuurt je door naar Daikin. */}
          <a className="button" href="/api/daikin/connect">
            Koppel Daikin
          </a>
        </>
      ) : (
        <DaikinUnits daikin={daikin} />
      )}
    </section>
  );
}

async function DaikinUnits({ daikin }: { daikin: NonNullable<ReturnType<typeof getDaikin>> }) {
  // Gebruikt de huidige tijd (is de kopie oud?), dus altijd per bezoek berekenen.
  await connection();
  const { units, fetchedAt, error } = await daikin.getUnits();
  return (
    <>
      {error && <p className="error">{error}</p>}
      {units.length === 0 && !error && <p className="muted">Geen toestellen gevonden in je Onecta-account.</p>}
      <div className="units">
        {units.map((unit) => (
          <DaikinUnitCard key={`${unit.gatewayId}/${unit.managementPointId}`} unit={unit} />
        ))}
      </div>
      <div className="section-foot">
        <span className="muted small-text">
          {fetchedAt
            ? `Bijgewerkt om ${new Date(fetchedAt).toLocaleTimeString("nl-BE", {
                hour: "2-digit",
                minute: "2-digit",
                timeZone: "Europe/Brussels",
              })}`
            : ""}
        </span>
        <form action={daikinRefreshAction}>
          <button className="button secondary small">Vernieuwen</button>
        </form>
        <form action={daikinDisconnectAction}>
          <button className="button secondary small">Ontkoppelen</button>
        </form>
      </div>
    </>
  );
}
