"use server";

import { refresh } from "next/cache";
import { getDaikin } from "@/lib/daikin";
import { parseCommand } from "@/lib/daikin/units";
import { requireUser } from "@/lib/session";

export type DaikinFormState = { error?: string };

/** Eén knop op een warmtepomp-kaart: aan/uit, modus of temperatuur. */
export async function daikinUnitAction(_prev: DaikinFormState, formData: FormData): Promise<DaikinFormState> {
  await requireUser();
  const daikin = getDaikin();
  if (!daikin) return { error: "Daikin is niet ingesteld." };

  const gatewayId = String(formData.get("gatewayId") ?? "");
  const managementPointId = String(formData.get("managementPointId") ?? "");
  const action = parseCommand(String(formData.get("command") ?? ""));
  if (!action) return { error: "Onbekende opdracht." };

  const result = await daikin.sendAction(gatewayId, managementPointId, action);
  refresh();
  return result;
}

export async function daikinRefreshAction(): Promise<void> {
  await requireUser();
  await getDaikin()?.getUnits({ force: true });
  refresh();
}

export async function daikinDisconnectAction(): Promise<void> {
  await requireUser();
  await getDaikin()?.disconnect();
  refresh();
}
