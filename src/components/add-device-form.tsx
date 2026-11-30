"use client";

import { useActionState } from "react";
import { addDeviceAction, type FormState } from "@/app/actions";
import { DEVICE_KINDS, MAX_NAME_LENGTH } from "@/lib/devices";

export function AddDeviceForm() {
  const [state, formAction, pending] = useActionState<FormState, FormData>(addDeviceAction, {});
  return (
    <form action={formAction} className="form">
      <label>
        Naam
        <input name="name" required maxLength={MAX_NAME_LENGTH} placeholder="bv. Warmtepomp living" />
      </label>
      <label>
        Soort
        <select name="kind" defaultValue="heat-pump">
          {Object.entries(DEVICE_KINDS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <button className="button" disabled={pending}>
        {pending ? "Bewaren…" : "Toestel toevoegen"}
      </button>
      {state.error && <p className="error">{state.error}</p>}
    </form>
  );
}
