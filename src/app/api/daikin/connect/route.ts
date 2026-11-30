import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { daikinConfig } from "@/lib/config";
import { authorizeUrl, STATE_COOKIE } from "@/lib/daikin/oauth";
import { requireUser } from "@/lib/session";

/** Start de koppeling: stuurt je naar de loginpagina van Daikin. */
export async function GET() {
  await requireUser();
  const config = daikinConfig();
  if (!config) redirect("/?daikin=niet-ingesteld");

  // Een willekeurige "state" beschermt tegen een vervalste terugkeer van Daikin.
  const state = randomBytes(24).toString("base64url");
  (await cookies()).set(STATE_COOKIE, state, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/api/daikin",
    maxAge: 600,
  });
  redirect(authorizeUrl(config, state));
}
