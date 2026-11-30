import "server-only";
import { betterAuth } from "better-auth";
import { nextCookies } from "better-auth/next-js";
import { authSecret, googleConfigured } from "@/lib/config";

/**
 * Better Auth in stateless modus: we geven geen `database` mee. De login zit
 * dan in een versleuteld cookie (JWE) en er is geen gebruikersdatabank nodig.
 *
 * We maken het object pas aan als het nodig is, zodat `npm run build` werkt
 * zonder geheimen.
 */
function createAuth() {
  return betterAuth({
    secret: authSecret(),
    baseURL: process.env.BETTER_AUTH_URL,
    socialProviders: googleConfigured()
      ? {
          google: {
            clientId: process.env.GOOGLE_CLIENT_ID!,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
            prompt: "select_account",
          },
        }
      : {},
    session: {
      // Hoe lang je ingelogd blijft: 30 dagen.
      expiresIn: 60 * 60 * 24 * 30,
    },
    // Laat Better Auth cookies zetten vanuit Server Actions.
    plugins: [nextCookies()],
  });
}

let auth: ReturnType<typeof createAuth> | undefined;

export function getAuth() {
  auth ??= createAuth();
  return auth;
}
