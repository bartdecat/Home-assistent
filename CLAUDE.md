# Afspraken voor dit project

@AGENTS.md

Home assistent: een webapp (pc, iPhone, iPad, MacBook) om warmtepompen te
bedienen en de P1-meter van de digitale elektriciteitsmeter te volgen.

## Communicatie

- De eigenaar schrijft Nederlands en is nieuw met deze technologieën. Antwoord
  in het Nederlands en leg kort uit wat je deed en waarom.
- Teksten in de app zijn in het Nederlands. Code (namen van functies en
  variabelen) in het Engels, uitleg in commentaar mag in het Nederlands.

## Stack (niet wijzigen zonder overleg)

- Next.js (nieuwste versie), App Router, React, TypeScript in strict mode.
  Code in `src/`, importeer via het alias `@/*`.
- Cache Components staat aan: wat cookies of headers leest (zoals de login),
  staat achter een `<Suspense>`-grens. Lees de docs in
  `node_modules/next/dist/docs/` voor je Next.js-API's gebruikt.
- Gewone CSS in `src/app/globals.css`, geen CSS-bibliotheek. Mobiel eerst:
  knoppen minstens 44px hoog, invoervelden 16px (anders zoomt iOS in).
- Better Auth in stateless modus: geen `database` meegeven. Het user-id is dan
  niet stabiel tussen logins; gebruik het **e-mailadres** (in kleine letters)
  als sleutel voor gebruikersgegevens.
- Upstash Redis via `getStore()` uit `src/lib/storage/store.ts`. Zonder
  `KV_REST_API_URL`/`KV_REST_API_TOKEN` valt dit lokaal terug op geheugen; in
  productie is dat een fout.
- De Upstash-databank is **gedeeld** met de app drankbestelling. `getStore()`
  zet voor elke sleutel `home-assistent:` (`src/lib/storage/prefixed-store.ts`);
  gebruik Redis nooit rechtstreeks buiten `getStore()`. Nooit `FLUSHDB`/`FLUSHALL`,
  en `KEYS`/`SCAN` alleen met het patroon `home-assistent:*`. Verander het
  voorvoegsel niet (bestaande gegevens worden dan onvindbaar).
- Lokale test-login alleen als `devLoginEnabled()` (niet productie en geen
  Google-sleutels). Nooit in productie.
- Toegang alleen voor `ALLOWED_EMAILS`. Leeg in productie = niemand.
- Controleer de login opnieuw in elke Server Action en route (`requireUser()`);
  vertrouw nooit alleen op wat de pagina toont.

## Daikin (warmtepompen)

- Lucht-lucht warmtepompen via de Daikin Onecta-cloud-API (`src/lib/daikin/`).
- Daglimiet van ongeveer 200 opvragingen: haal de toestand niet vaker op dan
  `CACHE_MS` (10 min), en pas na een opdracht de bewaarde kopie aan in plaats
  van alles opnieuw op te halen.
- De Daikin-sleutels staan versleuteld in Redis (`src/lib/crypto.ts`). Eén
  koppeling voor het hele huis, gedeeld door alle toegelaten gebruikers.
- Logica die niets met netwerk te maken heeft (omzetten, opdrachten bouwen)
  hoort in `units.ts` en krijgt tests.

## P1-meter (HomeWizard)

- De meter is alleen lokaal bereikbaar. De brug (`bridge/p1_bridge.py`, Python
  zonder extra pakketten, draait op de Raspberry Pi van de eigenaar) POST elke
  30 s naar `/api/p1` met `Authorization: Bearer P1_BRIDGE_TOKEN`.
- De app slaat alleen de laatste meting en de beginstand per dag op; let op de
  gratis limieten van Vercel en Upstash voor je meer opslaat.
- Vermogen: positief = afname van het net, negatief = injectie.

## Gegevens

- Alles wordt bewaard als `{ version, data }` (zie `src/lib/storage/versioned.ts`).
- Verandert de vorm: verhoog de versie-constante (bv. `DEVICES_VERSION`) en voeg
  een migratie toe in de bijhorende `Migrations` (`n` → `n + 1`), met een test
  die oude gegevens omzet. Verwijder nooit oude migraties.

## Geheimen

- Alle geheimen in omgevingsvariabelen, nooit in code of git.
- Elke nieuwe variabele krijgt uitleg in `.env.example` en, als het nodig is
  voor Vercel, een stap in de README.

## Werkwijze

- Werk op een eigen branch en open een pull request per afgeronde stap. De
  eigenaar merget zelf met *squash and merge*.
- Kleine stappen.
- Schrijf tests (Vitest, `*.test.ts` naast de code) voor de belangrijkste regels.
- Voor je pusht: `npm test`, `npm run lint` en `npm run build` moeten slagen.
- Houd de README bij (wat de app doet, lokaal draaien, mappentabel, Vercel-stappen).
