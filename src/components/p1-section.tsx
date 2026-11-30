import { connection } from "next/server";
import { AutoRefresh } from "@/components/auto-refresh";
import { loadOverview } from "@/lib/p1/store";
import { getStore } from "@/lib/storage/store";

export async function P1Section() {
  await connection(); // gebruikt de huidige tijd: altijd per bezoek
  const { latest, today, stale } = await loadOverview(getStore());

  return (
    <section className="card">
      <h2>Elektriciteit</h2>
      <AutoRefresh seconds={30} />
      {!latest ? (
        <p className="muted">
          Nog geen metingen ontvangen. Installeer de P1-brug op je Raspberry Pi (zie <code>bridge/README.md</code>).
        </p>
      ) : (
        <>
          {stale && (
            <p className="error">
              Geen nieuwe metingen sinds {formatTime(latest.measuredAt)}. Draait de brug op de Raspberry Pi nog?
            </p>
          )}
          <div className="power">
            <span className={`power-value ${latest.powerW < 0 ? "export" : ""}`}>{formatWatt(Math.abs(latest.powerW))}</span>
            <span className="muted">{latest.powerW < 0 ? "naar het net (injectie)" : "van het net"}</span>
          </div>
          <dl className="stats">
            {today && (
              <>
                <div>
                  <dt>Vandaag afgenomen</dt>
                  <dd>{formatKwh(today.importKwh)}</dd>
                </div>
                <div>
                  <dt>Vandaag geïnjecteerd</dt>
                  <dd>{formatKwh(today.exportKwh)}</dd>
                </div>
              </>
            )}
            {latest.averagePowerW !== null && (
              <div>
                <dt>Huidig kwartier</dt>
                <dd>{formatWatt(latest.averagePowerW)}</dd>
              </div>
            )}
            {latest.monthlyPeakW !== null && (
              <div>
                <dt>Maandpiek</dt>
                <dd>{formatWatt(latest.monthlyPeakW)}</dd>
              </div>
            )}
          </dl>
          <p className="muted small-text">Gemeten om {formatTime(latest.measuredAt)}</p>
        </>
      )}
    </section>
  );
}

function formatWatt(w: number): string {
  return w >= 1000
    ? `${(w / 1000).toLocaleString("nl-BE", { maximumFractionDigits: 2 })} kW`
    : `${Math.round(w).toLocaleString("nl-BE")} W`;
}

function formatKwh(kwh: number): string {
  return `${kwh.toLocaleString("nl-BE", { maximumFractionDigits: 2 })} kWh`;
}

function formatTime(ms: number): string {
  return new Date(ms).toLocaleTimeString("nl-BE", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    timeZone: "Europe/Brussels",
  });
}
