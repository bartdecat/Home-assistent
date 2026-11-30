import "server-only";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { getAuth } from "@/lib/auth";
import { authSecret, devLoginEnabled, isEmailAllowed } from "@/lib/config";
import { DEV_COOKIE, DEV_USER, verifyDevCookie } from "@/lib/dev-session";

export type User = { name: string; email: string; image?: string | null };

/** Wie is er ingelogd? Geeft null als niemand (of de test-login niet geldt). */
export async function getCurrentUser(): Promise<User | null> {
  // Eerst de request lezen: zo weet Next.js dat dit per bezoek gebeurt en
  // probeert het dit niet al tijdens `npm run build` uit te voeren.
  const requestHeaders = await headers();
  const requestCookies = await cookies();
  if (devLoginEnabled()) {
    const email = verifyDevCookie(requestCookies.get(DEV_COOKIE)?.value, authSecret());
    if (email) return { name: DEV_USER.name, email };
  }
  const session = await getAuth().api.getSession({ headers: requestHeaders });
  if (!session) return null;
  const { name, email, image } = session.user;
  return { name, email, image };
}

/**
 * Voor pagina's en acties die een ingelogde gebruiker met toegang vereisen.
 * Stuurt anders door naar /login.
 */
export async function requireUser(): Promise<User> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!isEmailAllowed(user.email)) redirect("/login?fout=geen-toegang");
  return user;
}
