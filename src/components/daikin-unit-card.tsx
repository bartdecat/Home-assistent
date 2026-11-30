"use client";

import { useActionState, type ReactNode } from "react";
import { daikinUnitAction, type DaikinFormState } from "@/app/daikin-actions";
import { clampSetpoint, modeLabel, type ClimateUnit } from "@/lib/daikin/units";

/**
 * Eén warmtepomp met knoppen. Elke knop verstuurt het formulier met een
 * "command" in de vorm "type:waarde", bv. "power:on" of "setpoint:21.5".
 */
export function DaikinUnitCard({ unit }: { unit: ClimateUnit }) {
  const [state, formAction, pending] = useActionState<DaikinFormState, FormData>(daikinUnitAction, {});
  const on = unit.power === "on";
  const sp = unit.setpoint;
  const step = sp ? Math.max(sp.step, 0.5) : 0.5;

  return (
    <form action={formAction} className="unit" aria-busy={pending}>
      <input type="hidden" name="gatewayId" value={unit.gatewayId} />
      <input type="hidden" name="managementPointId" value={unit.managementPointId} />

      <div className="unit-head">
        <div>
          <strong>{unit.name}</strong>
          <div className="muted small-text">
            {!unit.online ? "Offline" : on ? modeLabel(unit.mode) : "Uit"}
            {unit.error && " · storing"}
          </div>
        </div>
        <button
          className={`toggle ${on ? "on" : ""}`}
          name="command"
          value={`power:${on ? "off" : "on"}`}
          disabled={pending || !unit.online}
          aria-pressed={on}
          aria-label={on ? `${unit.name} uitzetten` : `${unit.name} aanzetten`}
        >
          {on ? "Aan" : "Uit"}
        </button>
      </div>

      <div className="unit-temps">
        <div>
          <span className="big">{formatTemp(unit.roomTemperature)}</span>
          <span className="muted small-text">binnen</span>
        </div>
        {unit.outdoorTemperature !== null && (
          <div>
            <span className="big">{formatTemp(unit.outdoorTemperature)}</span>
            <span className="muted small-text">buiten</span>
          </div>
        )}
      </div>

      {sp && (
        <div className="setpoint">
          <SubmitButton type="setpoint" value={clampSetpoint(sp.value - step, sp)} disabled={pending || !on}>
            −
          </SubmitButton>
          <div>
            <span className="big">{formatTemp(sp.value)}</span>
            <span className="muted small-text">gewenst</span>
          </div>
          <SubmitButton type="setpoint" value={clampSetpoint(sp.value + step, sp)} disabled={pending || !on}>
            +
          </SubmitButton>
        </div>
      )}

      {unit.modes.length > 0 && (
        <div className="modes" role="group" aria-label="Modus">
          {unit.modes.map((mode) => (
            <SubmitButton
              key={mode}
              type="mode"
              value={mode}
              disabled={pending || !unit.online || mode === unit.mode}
              active={mode === unit.mode}
            >
              {modeLabel(mode)}
            </SubmitButton>
          ))}
        </div>
      )}

      {state.error && <p className="error">{state.error}</p>}
    </form>
  );
}

/** Een knop die een opdracht "type:waarde" meestuurt. */
function SubmitButton({
  type,
  value,
  disabled,
  active,
  children,
}: {
  type: string;
  value: string | number;
  disabled?: boolean;
  active?: boolean;
  children: ReactNode;
}) {
  return (
    <button className={`chip ${active ? "active" : ""}`} name="command" value={`${type}:${value}`} disabled={disabled}>
      {children}
    </button>
  );
}

function formatTemp(value: number | null): string {
  return value === null ? "–" : `${value.toLocaleString("nl-BE", { maximumFractionDigits: 1 })}°`;
}
