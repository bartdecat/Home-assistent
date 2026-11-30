import { timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { getDaikin } from "@/lib/daikin";
import { STATE_COOKIE } from "@/lib/daikin/oauth";
import { requireUser } from "@/lib/session";

/** Daikin stuurt je hierheen terug na het inloggen. */
export async function GET(request: NextRequest) {
  await requireUser();
  const daikin = getDaikin();
  if (!daikin) redirect("/?daikin=niet-ingesteld");

  const params = request.nextUrl.searchParams;
  const code = params.get("code");
  const state = params.get("state") ?? "";
  const jar = await cookies();
  const expected = jar.get(STATE_COOKIE)?.value ?? "";
  jar.delete({ name: STATE_COOKIE, path: "/api/daikin" });

  const stateOk =
    expected.length > 0 &&
    expected.length === state.length &&
    timingSafeEqual(Buffer.from(expected), Buffer.from(state));
  if (!code || !stateOk) redirect("/?daikin=mislukt");

  let ok = true;
  try {
    await daikin.connect(code);
  } catch (err) {
    console.error("Daikin-koppeling mislukt", err);
    ok = false;
  }
  // redirect() buiten try/catch: het werkt door een speciale fout te gooien.
  redirect(ok ? "/?daikin=gekoppeld" : "/?daikin=mislukt");
}
