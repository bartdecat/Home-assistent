# Home assistent

Een webapp om mijn huis te bedienen vanaf pc, iPhone, iPad of MacBook. In de
eerste fase gaat het om de **warmtepompen** en de **P1-meter** van de digitale
elektriciteitsmeter.

Wat er nu al is:

- Inloggen met Google (of lokaal met een test-login).
- Alleen e-mailadressen uit `ALLOWED_EMAILS` krijgen toegang.
- **Elektriciteit (HomeWizard P1):** het huidige verbruik of de injectie,
  wat je vandaag afnam en injecteerde, het lopende kwartier en je maandpiek
  (capaciteitstarief). De pagina ververst elke 30 seconden. Een kleine brug op
  de Raspberry Pi stuurt de metingen door (zie [`bridge/README.md`](bridge/README.md)).
- **Warmtepompen (Daikin):** koppel je Daikin Onecta-account en bedien per
  toestel aan/uit, modus en gewenste temperatuur. Je ziet ook de binnen- en
  buitentemperatuur.
- Een pagina **Mijn toestellen** waar je warmtepompen en P1-meters toevoegt en
  verwijdert. Die lijst wordt bewaard in de databank. Later koppelen we die
  toestellen aan hun echte gegevens.

## Technologie in één oogopslag

| Onderdeel | Wat | Waarom |
| --- | --- | --- |
| [Next.js](https://nextjs.org) (App Router) | Het framework: pagina's, server en routes in één project | Draait vlot op Vercel, server en scherm in dezelfde code |
| React + TypeScript (strict) | De schermen en de taal | TypeScript vangt fouten op voor je de app draait |
| [Better Auth](https://better-auth.com) | Inloggen met Google | Stateless: de login zit versleuteld in een cookie, geen gebruikersdatabank nodig |
| [Upstash Redis](https://upstash.com) | De databank | Eenvoudig te koppelen via Vercel Storage |
| Gewone CSS | Opmaak in `src/app/globals.css` | Geen extra bibliotheek nodig |
| Vitest + ESLint | Tests en codecontrole | `npm test` en `npm run lint` |

## Lokaal draaien

Je hebt [Node.js](https://nodejs.org) 20 of nieuwer nodig.

```bash
npm install
npm run dev
```

Open http://localhost:3000 en klik op **Test-login (alleen lokaal)**. Zonder
`.env.local` werkt alles al: je krijgt de test-login en de gegevens worden in
het geheugen bewaard (weg na een herstart).

Wil je lokaal met Google of met de echte databank werken, kopieer dan
`.env.example` naar `.env.local` en vul de waarden in.

Handige commando's:

| Commando | Wat het doet |
| --- | --- |
| `npm run dev` | Start de app lokaal, met automatisch herladen |
| `npm test` | Draait de tests |
| `npm run lint` | Controleert de code op fouten en stijl |
| `npm run build` | Bouwt de app zoals op Vercel |

## Mappen

| Map / bestand | Inhoud |
| --- | --- |
| `src/app/` | Pagina's en routes (App Router). Elke map is een adres. |
| `src/app/page.tsx` | Startpagina: Mijn toestellen |
| `src/app/login/` | Loginpagina |
| `src/app/api/auth/[...all]/` | De adressen van Better Auth (Google-login, afmelden) |
| `src/app/api/daikin/` | Daikin koppelen: `connect` stuurt je naar Daikin, `callback` ontvangt je terug |
| `src/app/api/p1/` | Ontvangt de P1-metingen van de brug (met geheime sleutel) |
| `src/app/daikin-actions.ts` | Server Actions voor de warmtepompen (knoppen, vernieuwen, ontkoppelen) |
| `src/app/actions.ts` | Server Actions: wat er gebeurt als je een formulier verstuurt |
| `src/app/globals.css` | Alle opmaak |
| `src/components/` | Herbruikbare schermonderdelen die in de browser draaien |
| `src/lib/config.ts` | Instellingen uit omgevingsvariabelen (test-login, toegelaten e-mails, geheim) |
| `src/lib/auth.ts`, `session.ts` | Login instellen en de ingelogde gebruiker opvragen |
| `src/lib/dev-session.ts` | De lokale test-login |
| `src/lib/daikin/` | Daikin: login (`oauth.ts`), gegevens omzetten en opdrachten (`units.ts`), ophalen en bewaren (`service.ts`) |
| `src/lib/p1/` | P1-metingen controleren (`reading.ts`) en bewaren, verbruik vandaag (`store.ts`) |
| `bridge/` | De P1-brug voor de Raspberry Pi (Python, zonder extra pakketten) en de installatie-uitleg |
| `src/lib/crypto.ts` | Versleuteling van de Daikin-sleutels in de databank |
| `src/lib/devices.ts` | Toestellen: controleren, bewaren, teruglezen |
| `src/lib/storage/` | De databank (Redis of geheugen), het voorvoegsel `home-assistent:` voor alle sleutels, en versienummers met migraties |
| `*.test.ts` | Tests, naast de code die ze testen |
| `.env.example` | Alle omgevingsvariabelen met uitleg |
| `CLAUDE.md` | Afspraken voor dit project |

## Op Vercel zetten

1. **Project aanmaken.** Ga naar [vercel.com/new](https://vercel.com/new), kies
   de GitHub-repo `Home-assistent` en klik op *Deploy*. De eerste keer mag dat
   mislukken of een foutpagina tonen, want de instellingen hieronder ontbreken nog.
2. **Databank koppelen.** In het Vercel-project: *Storage*. Twee mogelijkheden:
   - **Bestaande databank delen** (bv. die van drankbestelling; het gratis
     Upstash-plan laat maar één databank toe): kies de bestaande Upstash-databank
     en klik *Connect Project* → kies `Home-assistent`.
   - **Nieuwe databank:** *Create Database* → **Upstash for Redis** → koppel aan dit project.

   Vercel zet dan zelf `KV_REST_API_URL` en `KV_REST_API_TOKEN` klaar.

   > **Gedeelde databank:** alle sleutels van deze app beginnen met
   > `home-assistent:` (bv. `home-assistent:p1:latest`). Zo botsen ze nooit met
   > die van een andere app. Wis daarom nooit de hele databank (`FLUSHDB` of
   > *Flush* in de Upstash-console): dan ben je ook de gegevens van de andere
   > app kwijt. Wil je alleen de gegevens van Home assistent bekijken of wissen,
   > zoek dan in de Upstash-console (*Data Browser*) op `home-assistent:*`.
3. **Google-login aanmaken.**
   1. Ga naar [Google Cloud Console](https://console.cloud.google.com/) en maak
      een project (bv. "Home assistent").
   2. *APIs & Services* → *OAuth consent screen*: kies *External*, vul een naam
      en je e-mail in. Voeg je eigen adres toe als *test user*.
   3. *APIs & Services* → *Credentials* → *Create credentials* → *OAuth client ID*
      → type *Web application*.
   4. Bij *Authorized redirect URIs* zet je
      `https://JOUW-APP.vercel.app/api/auth/callback/google`
      (en voor lokaal testen eventueel `http://localhost:3000/api/auth/callback/google`).
   5. Kopieer de *Client ID* en *Client secret*.
4. **Daikin-app aanmaken** (om je warmtepompen te bedienen).
   1. Ga naar het [Daikin-ontwikkelaarsportaal](https://developer.cloud.daikineurope.com)
      en log in met hetzelfde account als in de Onecta-app.
   2. Maak een nieuwe app (*My Apps* → *Create*). Geef als redirect-URI
      `https://JOUW-APP.vercel.app/api/daikin/callback`.
   3. Noteer de *Client ID* en het *Client secret* (het geheim zie je maar één keer).
   4. Daikin laat ongeveer 200 opvragingen per dag toe. Daarom haalt de app de
      toestand hoogstens om de 10 minuten op; "Vernieuwen" kan ten vroegste na
      een minuut.
5. **Omgevingsvariabelen.** In Vercel: *Settings* → *Environment Variables*.
   Voeg toe (uitleg staat in `.env.example`):
   - `BETTER_AUTH_SECRET`: maak met `openssl rand -base64 32`
   - `BETTER_AUTH_URL`: `https://JOUW-APP.vercel.app`
   - `GOOGLE_CLIENT_ID` en `GOOGLE_CLIENT_SECRET`
   - `ALLOWED_EMAILS`: je eigen Gmail-adres (meerdere gescheiden door komma's)
   - `DAIKIN_CLIENT_ID` en `DAIKIN_CLIENT_SECRET`
   - `P1_BRIDGE_TOKEN`: maak met `openssl rand -hex 32`
6. **Opnieuw deployen.** *Deployments* → bij de laatste: *Redeploy*. Nieuwe
   variabelen werken pas na een nieuwe deploy.
7. **Daikin koppelen.** Open de app, klik bij *Warmtepompen* op *Koppel Daikin*
   en log in bij Daikin. Je komt terug in de app en ziet je toestellen.
8. **P1-brug installeren** op de Raspberry Pi: volg [`bridge/README.md`](bridge/README.md).
9. Open de app op je iPhone en kies in Safari *Deel* → *Zet op beginscherm*; dan
   opent ze als een gewone app.

Elke pull request krijgt op Vercel automatisch een eigen *preview*-adres. Google
aanvaardt alleen de redirect-adressen die je in stap 3 opgaf, dus inloggen werkt
enkel op het hoofdadres.
