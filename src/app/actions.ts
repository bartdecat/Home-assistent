"use server";

import { cookies, headers } from "next/headers";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { getAuth } from "@/lib/auth";
import { authSecret, devLoginEnabled } from "@/lib/config";
import { DEV_COOKIE, DEV_USER, signDevCookie } from "@/lib/dev-session";
import { addDevice, parseDeviceInput, removeDevice } from "@/lib/devices";
import { requireUser } from "@/lib/session";
import { getStore } from "@/lib/storage/store";

export type FormState = { error?: string };

/** Server Actions draaien op de server; we controleren de login dus hier opnieuw. */
export async function addDeviceAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const input = parseDeviceInput(formData.get("name"), formData.get("kind"));
  if (!input.ok) return { error: input.error };
  await addDevice(getStore(), user.email, input);
  refresh();
  return {};
}

export async function removeDeviceAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const id = formData.get("id");
  if (typeof id === "string") await removeDevice(getStore(), user.email, id);
  refresh();
}

export async function devLoginAction(): Promise<void> {
  if (!devLoginEnabled()) throw new Error("De test-login is niet beschikbaar.");
  (await cookies()).set(DEV_COOKIE, signDevCookie(DEV_USER.email, authSecret()), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
  });
  redirect("/");
}

export async function signOutAction(): Promise<void> {
  (await cookies()).delete(DEV_COOKIE);
  await getAuth()
    .api.signOut({ headers: await headers() })
    .catch(() => undefined); // Niet ingelogd via Google: niets af te melden.
  redirect("/login");
}
