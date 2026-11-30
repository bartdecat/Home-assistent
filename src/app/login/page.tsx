import { Suspense } from "react";
import { redirect } from "next/navigation";
import { devLoginAction, signOutAction } from "@/app/actions";
import { GoogleSignIn } from "@/components/google-sign-in";
import { devLoginEnabled, googleConfigured, isEmailAllowed } from "@/lib/config";
import { getCurrentUser } from "@/lib/session";

export default function LoginPage() {
  return (
    <main className="container narrow">
      <section className="card">
        <h1>Home assistent</h1>
        <Suspense fallback={<p className="muted">Laden…</p>}>
          <LoginOptions />
        </Suspense>
      </section>
    </main>
  );
}

async function LoginOptions() {
  const user = await getCurrentUser();

  if (user && isEmailAllowed(user.email)) redirect("/");

  if (user) {
    return (
      <>
        <p className="error">{user.email} heeft geen toegang tot deze app.</p>
        <form action={signOutAction}>
          <button className="button secondary">Afmelden</button>
        </form>
      </>
    );
  }

  return (
    <>
      <p className="muted">Meld je aan om verder te gaan.</p>
      <div className="stack">
        {googleConfigured() && <GoogleSignIn />}
        {devLoginEnabled() && (
          <form action={devLoginAction}>
            <button className="button">Test-login (alleen lokaal)</button>
          </form>
        )}
        {!googleConfigured() && !devLoginEnabled() && (
          <p className="error">Google-login is niet ingesteld. Zie de README.</p>
        )}
      </div>
    </>
  );
}
