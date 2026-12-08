# Statistieken in het beheer: bouwplan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Een pagina Statistieken in het beheer met bezoekers (eigen meting zonder cookies), vacatures, leads uit elke bron met hun herkomst (UTM), Google (Search Console) en snelheid/uptime.

**Architecture:** De website stuurt meldingen via een eigen route (`/api/m`) door naar het beheer (`/api/meting`, met geheim). Het beheer berekent daar de bezoekerscode van de dag en bewaart in Supabase. Leads krijgen herkomstkolommen; een trigger schrijft anonieme leadgebeurtenissen. Het dashboard leest alleen geaggregeerde SQL-functies. `pg_cron` en `pg_net` doen zoutwissel, opruimen en uptime.

**Tech Stack:** Next.js 16.4.6 (website en `beheer/`), React 19, Supabase Postgres met RLS, `pg_cron` en `pg_net`, `node --experimental-strip-types --test` voor unit tests, een tijdelijke lokale Postgres voor databasetests (zoals `beheer/scripts/test-revisies.sh`), eigen SVG-grafieken.

**Spec:** `docs/superpowers/specs/2026-12-08-statistieken-design.md`

## Global Constraints

- Werk in `/Users/samsteylaerts/specified-website-statistieken` (losse HEAD op `origin/main`). Push met `git push origin HEAD:main`. Geen branches of PR's.
- Lees eerst de relevante gids in `node_modules/next/dist/docs/` (Next.js 16 wijkt af; `after()`, `useReportWebVitals`, route handlers).
- Elke commit die website of beheer wijzigt: werk de handmatige delen 1 tot 8 van `DRAAIBOEK.md` bij, draai `scripts/draaiboek-bijwerken.sh` en neem `DRAAIBOEK.md` mee in dezelfde commit.
- Geen nieuwe npm-afhankelijkheden, ook geen grafiekbibliotheek. Lees de dataviz-skill voordat je de eerste grafiek schrijft.
- Bewaar nooit een IP-adres, een volledige user agent, een volledige verwijzer-URL of een querystring buiten `utm_source`, `utm_medium` en `utm_campaign`.
- Lezen van meetgegevens mag alleen een beheerder (`privaat.is_beheerder()`, inclusief tweestapslogin zoals bij de leads). Anoniem en redacteurs mogen niets lezen of schrijven.
- Vercel Analytics, Speed Insights en de cookiebanner blijven ongewijzigd.
- Dagen en periodes in Europe/Brussels.
- Engelse tekst op de website in Amerikaans Engels. In de teksten: geen streepjes of middenpunten als scheiding, geen kapitalen-labels (huisstijl, `DESIGN.md`).
- Bewaartermijn: ruwe weergaven, gebeurtenissen, vitals en uptime 13 maanden; leadgebeurtenissen onbeperkt.
- Productiehosts voor de meting: standaard `specified.be` en `www.specified.be`, uit te breiden met `NEXT_PUBLIC_METING_HOSTS` (kommagescheiden).
- PageSpeed mobiel op home en blog blijft 95 tot 100 na de deploy.
- Het repo is publiek: geen geheimen of beveiligingszwaktes in documentatie of commits.

## Review Focus

1. **Het beheer laadt de website in een frame of revisietabblad**: er mag geen enkele weergave geteld worden. Getest in Task 4 (`magMeten` met frame en `window.name === "specified-revisie"`).
2. **Een formulier wordt verstuurd zonder gemeten bezoek** (eerste bezoek op een vorige dag, toestel uitgesloten, meting stuk): de lead moet gewoon bewaard worden met herkomst "onbekend", nooit een fout geven. Getest in Task 5.
3. **Een beheerder verwijdert een lead, en de bewaarcron verwijdert een kandidaat**: handmatig verwijdert ook de gebeurtenissen, de cron laat ze anoniem staan. Getest in Task 2 (SQL) en Task 5 (actie).
4. **Een lege periode** (vóór de livegang, of een vacature zonder bezoeken): elke grafiek en tabel toont een lege toestand, geen `NaN` of deling door nul in de conversie. Getest in Task 1 (`deel`) en Task 7.
5. **Vervalste of te grote meldingen** naar `/api/m` of `/api/meting` (verkeerde origin, zonder geheim, 10 kB pad, onbekend soort): geweigerd zonder opslag. Getest in Task 3.

---

### Task 1: Pure hulpfuncties in het beheer

**Files:**
- Create: `beheer/lib/statistiek/kanaal.ts`, `beheer/lib/statistiek/toestel.ts`, `beheer/lib/statistiek/periode.ts`, `beheer/lib/statistiek/utm.ts`
- Test: `beheer/tests/statistiek.test.ts`

**Interfaces:**
- Produces:
  - `type Kanaal = "google" | "linkedin" | "vacaturesite" | "campagne" | "rechtstreeks" | "andere"`
  - `kanaalVan(i: { verwijzerHost: string | null; utmSource: string | null; utmMedium: string | null; eigenHost: string }): Kanaal`. Regels: een UTM wint (`utm_source` linkedin → linkedin, een host uit de vacaturelijst → vacaturesite, anders campagne); zonder verwijzer of met de eigen host → rechtstreeks; zoekmachines (google.*, bing.com, duckduckgo.com, ecosia.org) → google; linkedin.com en lnkd.in → linkedin; vacaturesites (indeed.*, stepstone.be, jobat.be, vdab.be, ictjob.be) → vacaturesite; anders andere.
  - `KANAAL_LABEL: Record<Kanaal, string>` ("Google", "LinkedIn", "Vacaturesites", "Campagne", "Rechtstreeks", "Andere sites")
  - `isBot(ua: string): boolean` en `toestelVan(ua: string): "mobiel" | "tablet" | "desktop"`
  - `type Periode = { sleutel: "7d" | "30d" | "90d" | "12m"; van: string; tot: string; vorigeVan: string; vorigeTot: string }` (datums `YYYY-MM-DD`, `tot` inbegrepen); `periodeVan(param: string | undefined, nu: Date): Periode` (standaard 30d, Brusselse dag)
  - `deel(teller: number, noemer: number): number | null` (null bij noemer 0)
  - `type UtmDoel = "linkedin" | "indeed" | "stepstone" | "jobat" | "vdab" | "mail" | "nieuwsbrief" | "qr"`; `utmLink(basis: string, doel: UtmDoel, campagne: string): string`; `UTM_DOELEN: Record<UtmDoel, { label: string; source: string; medium: string }>` (linkedin/social, indeed/vacaturesite, stepstone/vacaturesite, jobat/vacaturesite, vdab/vacaturesite, mail/email, nieuwsbrief/email, qr/offline)

- [ ] **Step 1: Write the failing tests** in `beheer/tests/statistiek.test.ts` (stijl van `revisies.test.ts`):
  - `kanaalVan` met `{verwijzerHost:"www.google.be"}` → `"google"`; `"lnkd.in"` → `"linkedin"`; `"be.indeed.com"` → `"vacaturesite"`; null → `"rechtstreeks"`; eigen host `"specified.be"` → `"rechtstreeks"`; `utmSource:"linkedin"` met verwijzer google → `"linkedin"`; `utmSource:"stepstone"` → `"vacaturesite"`; `utmSource:"nieuwsbrief"` → `"campagne"`; `"example.org"` → `"andere"`.
  - `isBot("Mozilla/5.0 (compatible; Googlebot/2.1)") === true`, `isBot("HeadlessChrome/120")` true, een gewone Safari iPhone-UA false; `toestelVan` iPhone → mobiel, iPad → tablet, Mac Safari → desktop.
  - `periodeVan("7d", new Date("2026-12-08T23:30:00Z"))` → `van "2026-12-03"`, `tot "2026-12-09"` (in Brussel is het dan al 9 december), `vorigeTot "2026-12-02"`; `periodeVan("bogus", …).sleutel === "30d"`.
  - `deel(3, 0) === null`, `deel(1, 4) === 0.25`.
  - `utmLink("https://specified.be/vacatures/plc-engineer", "linkedin", "plc-engineer")` bevat `utm_source=linkedin&utm_medium=social&utm_campaign=plc-engineer`; een bestaande querystring blijft behouden.
- [ ] **Step 2:** `cd beheer && node --experimental-strip-types --test tests/statistiek.test.ts` → FAIL (module ontbreekt).
- [ ] **Step 3:** Implementeer de vier bestanden met de signaturen hierboven (zonder `server-only`, zodat de tests ze kunnen laden).
- [ ] **Step 4:** Zelfde commando → PASS. Daarna `npm run typecheck` in `beheer`.
- [ ] **Step 5:** Commit "Statistieken: kanalen, toestel, periodes en UTM-links".

### Task 2: Databaseschema, rechten en leadgebeurtenissen

**Files:**
- Create: `beheer/supabase/migrations/20261208_03_statistieken.sql`
- Create: `beheer/tests/statistieken.sql`, `beheer/scripts/test-statistieken.sh` (kopie van het patroon in `test-revisies.sh`: eigen tijdelijke database, poort 55440, eerst de bestaande migraties tot en met `20261208_02_lead_dossier.sql`, dan de nieuwe, dan de test)

**Interfaces:**
- Produces (tabellen, alle met RLS en `select` alleen voor `privaat.is_beheerder()`, geen insert/update voor `anon`/`authenticated`):
  - `public.meting_weergaven(id bigint identity, tijd timestamptz default now(), pad text ≤300, taal text nl|en, kanaal text, verwijzer text ≤200 null, utm_source/utm_medium/utm_campaign text ≤100 null, toestel text, land char(2) null, bezoeker text not null)`; index op `(tijd)`, `(bezoeker, tijd)` en `(pad, tijd)`
  - `public.meting_gebeurtenissen(id, tijd, soort text check in ('telefoon','email','linkedin','solliciteer','formulier_open','formulier_verstuurd'), pad, bezoeker)`
  - `public.meting_vitals(id, tijd, pad, toestel, naam text check in ('LCP','INP','CLS','FCP','TTFB'), waarde double precision)`
  - `privaat.meting_zout(dag date primary key, zout bytea not null)`, voor niemand leesbaar
  - `public.uptime_controles(id, tijd, status int null, ms int null, ok boolean)`
  - `public.statistiek_instellingen(id boolean primary key default true check(id), health_url text null)`, alleen voor beheerders leesbaar en wijzigbaar
  - `public.lead_gebeurtenissen(id bigint identity, lead_id uuid null references public.leads(id) on delete set null, soort text check in ('nieuw','gewonnen','geplaatst'), dag date, pipeline text, bron_stat text check in ('website','zelf','bullhorn'), formulier text null, vacature_slug text null, herkomst text null, kanaal text null, utm_campaign text null, taal text, doorlooptijd_dagen int null)`; beheerders mogen lezen en verwijderen (voor handmatig verwijderen, Task 5)
  - Nieuwe kolommen op `public.leads`: `ontstaan_op timestamptz not null default now()`, `vacature_slug text null` (zelfde slugcheck als vacatures), `herkomst_kanaal text null`, `utm_source/utm_medium/utm_campaign text null`, `herkomst_verwijzer text null`, `herkomst_landingspagina text null`, `herkomst_handmatig text null check in ('linkedin','netwerk','beurs','telefoon','vacaturesite','andere')`
  - Functies (security definer, `search_path = ''`, `execute` alleen voor `service_role`):
    - `privaat.bezoekerscode(p_ip text, p_ua text, p_host text) returns text`: hex van `sha256(zout_van_vandaag || ip || ua || host)`; maakt het zout van vandaag (Brusselse dag) aan met `gen_random_bytes(32)` als het ontbreekt.
    - `privaat.eerste_bezoek(p_code text) returns table(kanaal text, verwijzer text, utm_source text, utm_medium text, utm_campaign text, pad text)`: de eerste weergave van vandaag met die code.
    - `privaat.zout_wisselen()`: wist elk zout van vóór vandaag.
    - `privaat.statistiek_opruimen()`: wist ruwe rijen ouder dan 13 maanden.
  - Dashboardfuncties (security invoker, `execute` voor `authenticated`, RLS doet de rest), alle met `(p_van date, p_tot date)` en Brusselse dagen:
    - `public.stat_reeks(p_van, p_tot) returns table(dag date, bezoekers int, weergaven int, nieuwe_leads int)` (bezoekers = aantal verschillende codes per dag; ook dagen met 0)
    - `public.stat_toppen(p_van, p_tot, p_dimensie text) returns table(sleutel text, bezoekers int, weergaven int)` met dimensie in `pad|kanaal|verwijzer|utm_campaign|toestel|land|taal`; andere waarden geven een fout
    - `public.stat_klikken(p_van, p_tot) returns table(soort text, aantal int)`
    - `public.stat_vacatures(p_van, p_tot) returns table(slug text, titel text, ingevuld boolean, bezoekers int, sollicitaties_web int, kandidaten_ander int, top_kanaal text)`
    - `public.stat_leads(p_van, p_tot, p_dimensie text) returns table(sleutel text, pipeline text, nieuw int, gewonnen int)` met dimensie in `bron_stat|formulier|herkomst|kanaal|utm_campaign|vacature_slug`
    - `public.stat_uitkomst(p_van, p_tot) returns table(pipeline text, gewonnen int, afgesloten int, gem_doorlooptijd numeric)`
    - `public.stat_vitals(p_van, p_tot) returns table(pad text, toestel text, naam text, p75 double precision, metingen int)`
    - `public.stat_uptime(p_van, p_tot) returns table(controles int, ok int, gem_ms int)` en `public.stat_storingen(p_van, p_tot) returns table(begin timestamptz, einde timestamptz)`
  - Triggers op `public.leads`:
    - `before insert or update`: zet `vacature_slug` uit `pagina` als dat matcht op `^/(en/)?vacatures/([a-z0-9-]+)$` en het veld leeg is.
    - `after insert`: gebeurtenis "nieuw". `bron_stat` = website als `bron <> 'handmatig'`, bullhorn als `extern_bron = 'bullhorn'`, anders zelf. `herkomst` = `velden->>'herkomst'` of `herkomst_handmatig`. `dag` = Brusselse dag van `ontstaan_op`.
    - `after update`: bij een fase naar gewonnen of geplaatst een gebeurtenis met `doorlooptijd_dagen` = dagen tussen `ontstaan_op` en nu; bij een fase weg uit gewonnen of geplaatst de gebeurtenis van die lead wissen; bij een gewijzigde bron, vacature of herkomst de "nieuw"-gebeurtenis van die lead bijwerken.
  - Backfill: `ontstaan_op = aangemaakt`, `vacature_slug` uit `pagina`, één "nieuw"-gebeurtenis per bestaande lead en één winst per lead die al gewonnen of geplaatst is.

- [ ] **Step 1: Write the failing SQL test** `beheer/tests/statistieken.sql`, met `do`-blokken die met `raise exception` falen, in de stijl van `tests/revisies.sql`. De test controleert:
  - anoniem en een redacteur lezen 0 rijen uit `meting_weergaven` en `lead_gebeurtenissen`; insert als `authenticated` faalt;
  - `privaat.bezoekerscode` geeft twee keer dezelfde code voor dezelfde invoer en een andere code na `zout_wisselen()` plus een nieuw zout;
  - een insert in `leads` (bron sollicitatie, pagina `/vacatures/plc-engineer`) geeft `vacature_slug = 'plc-engineer'` en één gebeurtenis "nieuw" met `bron_stat = 'website'`;
  - een handmatige lead met `extern_bron = 'bullhorn'` geeft `bron_stat = 'bullhorn'`;
  - fase naar geplaatst geeft één gebeurtenis "geplaatst"; terug naar gesprek wist ze;
  - na `delete from leads` blijft de gebeurtenis staan met `lead_id is null`;
  - `stat_reeks` over 7 dagen geeft 7 rijen;
  - `stat_toppen(…, 'drop table')` faalt.
- [ ] **Step 2:** `bash beheer/scripts/test-statistieken.sh` → FAIL (tabellen ontbreken).
- [ ] **Step 3:** Schrijf de migratie volgens het Interfaces-blok. Vul de anonieme gebeurtenissen nooit uit naam, e-mail of bericht.
- [ ] **Step 4:** `bash beheer/scripts/test-statistieken.sh` → alle blokken slagen; `bash beheer/scripts/test-revisies.sh` slaagt nog.
- [ ] **Step 5:** Commit "Statistieken: schema, rechten en leadgebeurtenissen" (nog niet op productie).

### Task 3: Ontvangst in het beheer (`/api/meting`)

**Files:**
- Create: `beheer/app/api/meting/route.ts`, `beheer/lib/statistiek/melding.ts`
- Test: `beheer/tests/statistiek.test.ts` (uitbreiden)

**Interfaces:**
- Consumes: `kanaalVan`, `isBot`, `toestelVan` (Task 1); `privaat.bezoekerscode` (Task 2), aangeroepen als RPC via `supabaseAdmin()`. Stel daarvoor een publieke wrapper `public.meting_code(...)` met `execute` alleen voor `service_role` voor, als PostgREST het schema `privaat` niet blootstelt.
- Produces:
  - `type Melding = { soort: "weergave"; pad: string; taal: "nl" | "en"; verwijzer: string | null; utm: { source: string | null; medium: string | null; campaign: string | null } } | { soort: "klik"; klik: "telefoon" | "email" | "linkedin" | "solliciteer" | "formulier_open" | "formulier_verstuurd"; pad: string } | { soort: "vital"; naam: "LCP" | "INP" | "CLS" | "FCP" | "TTFB"; waarde: number; pad: string }`
  - `leesMelding(ruw: unknown): Melding | null`: strikt. Pad begint met `/` en is hoogstens 300 tekens zonder `//`. De verwijzer wordt tot de host ingekort. UTM-waarden zijn hoogstens 100 tekens. Een vital is een eindig getal tussen 0 en 120000.
  - `POST /api/meting`: header `Authorization: Bearer ${METING_GEHEIM}` (vergelijking zoals `toegestaan` in `beheer/app/api/leads/route.ts`). De body is JSON `{ melding, ip, ua, host, land }`, maximaal 4 kB. Antwoord 204, 401 of 400. Bij `isBot(ua)` of een host buiten `METING_HOSTS` volgt 204 zonder opslag. Na 120 meldingen per bezoekerscode per uur volgt ook 204 zonder opslag, met een limiet in het geheugen per serverinstantie, zoals het formulier per IP doet.

- [ ] **Step 1:** Tests voor `leesMelding`: geldige weergave wordt behouden; pad `"//evil.be"` → null; pad van 301 tekens → null; `soort: "drop"` → null; verwijzer `"https://www.linkedin.com/feed/?x=1"` wordt `"www.linkedin.com"`; vital `NaN` → null.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implementeer `leesMelding` en de route (`runtime = "nodejs"`). De route berekent de code via RPC en voegt in de juiste tabel in met `supabaseAdmin()`. Het kanaal wordt pas hier bepaald (`eigenHost` = de host uit de melding).
- [ ] **Step 4:** Tests → PASS; `npm run typecheck`. Lokaal met `npm run dev`: `curl -X POST localhost:3004/api/meting` zonder geheim → 401; met geheim en een body van 5 kB → 400.
- [ ] **Step 5:** Commit.

### Task 4: Meting op de website

**Files:**
- Create: `app/api/m/route.ts`, `components/Meting.tsx`, `lib/meting.ts`, `app/[taal]/niet-meten/page.tsx` (`noindex`, NL en EN)
- Modify: `app/layout.tsx:99-100` (`<Meting />` naast `<AnalyticsGate />`)
- Test: `tests/meting.test.ts` (nieuw, `node --experimental-strip-types --test tests/meting.test.ts` vanuit de hoofdmap)

**Interfaces:**
- Consumes: het `Melding`-formaat van Task 3 (de website stuurt `melding`; ip, ua, host en land voegt de route toe).
- Produces:
  - `magMeten(o: { host: string; inFrame: boolean; vensterNaam: string; webdriver: boolean; uitgesloten: boolean; hosts: string[] }): boolean` in `lib/meting.ts`
  - `NIET_METEN_KEY = "specified-niet-meten"` (localStorage)
  - `klikSoort(a: { href: string; dataMeet: string | null }): Melding["klik"] | null` (`tel:` → telefoon, `mailto:` → email, linkedin.com → linkedin, anders `data-meet`)
  - `POST /api/m`: controleert de `Origin` tegen de eigen host, maximaal 2 kB, antwoordt meteen 204 en stuurt met `after()` door naar `${BEHEER_URL}/api/meting` met `METING_GEHEIM`, ip uit `x-forwarded-for` (eerste waarde), ua, host en `x-vercel-ip-country`. Zonder geheim of beheeradres gebeurt er niets.
  - `<Meting />`: een clientcomponent. Ze stuurt een weergave bij elke wijziging van `usePathname()` (niet bij de eerste render op de server), luistert met één gedelegeerde `click`-listener op `document` naar `a` en `[data-meet]`, en gebruikt `useReportWebVitals` voor de vitals. Alles gaat via `navigator.sendBeacon("/api/m", blob)` met `fetch(..., { keepalive: true })` als terugval. Ze leest `document.referrer` alleen bij de eerste weergave van het bezoek (daarna `null`) en de UTM uit `location.search`.
  - `/niet-meten`: knoppen "Dit toestel niet meetellen" en "Toch weer meetellen" die `NIET_METEN_KEY` zetten of wissen.
  - Voeg `data-meet="solliciteer"` toe aan de knop Solliciteer en `data-meet="formulier_open"` aan de knoppen naar de formulieren. Stuur na "Verstuurd." in `components/Formulier.tsx` een klik `formulier_verstuurd`.

- [ ] **Step 1:** Tests voor `magMeten`:
  - host `specified.be` zonder frame → true;
  - `inFrame: true` → false;
  - `vensterNaam: "specified-revisie"` → false;
  - `webdriver: true` → false;
  - `uitgesloten: true` → false;
  - host `specified-website.vercel.app` niet in de lijst → false.

  Tests voor `klikSoort`: `tel:+32…` → telefoon, `https://www.linkedin.com/company/x` → linkedin, `/contact` zonder `data-meet` → null.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implementeer de bestanden. `Meting` laadt niets zwaars: geen GSAP, geen extra bundel boven 2 kB gzip.
- [ ] **Step 4:** Tests → PASS; `npm run lint` en `npm run build` in de hoofdmap. Lokaal met `NEXT_PUBLIC_METING_HOSTS=localhost` en het beheer op 3004:
  - een paginawissel geeft een rij in `meting_weergaven`;
  - de live editor in het beheer geeft geen rij;
  - `/niet-meten` aanzetten geeft geen rij meer.
- [ ] **Step 5:** Commit.

### Task 5: Herkomst per lead

**Files:**
- Modify: `app/api/formulier/route.ts` (ip, ua en host meegeven aan `stuurNaarBeheer`), `lib/leads-doorsturen.ts` (velden `ip`, `ua`, `host` in de FormData)
- Modify: `beheer/app/api/leads/route.ts` (code berekenen, `eerste_bezoek` opvragen, herkomstkolommen invullen; een fout daarin mag de insert nooit blokkeren)
- Modify: `beheer/lib/leads.ts` (`HERKOMST_HANDMATIG: Record<…, string>` met linkedin "LinkedIn", netwerk "Netwerk of doorverwijzing", beurs "Beurs of event", telefoon "Telefoon", vacaturesite "Vacaturesite", andere "Andere")
- Modify: `beheer/lib/acties/leads.ts` (`maakLead` en `wijzigLead` lezen `herkomst_handmatig`; `verwijderLead` wist eerst `lead_gebeurtenissen` van die lead)
- Modify: `beheer/app/(beheer)/leads/nieuw/page.tsx` en het formulier op `leads/[id]/page.tsx` (keuzelijst Herkomst), en een blok "Herkomst" op de detailpagina (kanaal, campagne, verwijzer, landingspagina, antwoord op de herkomstvraag; "Onbekend" als alles leeg is)
- Test: `beheer/tests/statistiek.test.ts` (uitbreiden)

**Interfaces:**
- Consumes: `privaat.bezoekerscode` en `privaat.eerste_bezoek` (Task 2), `KANAAL_LABEL` (Task 1).
- Produces: `herkomstVoorLead(r: { kanaal: string | null; utm_source: string | null; utm_medium: string | null; utm_campaign: string | null; verwijzer: string | null; pad: string | null } | null): { herkomst_kanaal: string; utm_source: string | null; utm_medium: string | null; utm_campaign: string | null; herkomst_verwijzer: string | null; herkomst_landingspagina: string | null }` in `beheer/lib/statistiek/melding.ts` (null → `herkomst_kanaal: "onbekend"`, de rest null).

- [ ] **Step 1:** Tests: `herkomstVoorLead(null).herkomst_kanaal === "onbekend"`; een rij met kanaal linkedin en campagne `plc-engineer` wordt overgenomen.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implementeer. In de leads-route zit het opvragen van de herkomst in een `try` met een timeout van 1500 ms; lukt het niet, dan gaat het verder met `herkomstVoorLead(null)`.
- [ ] **Step 4:** Tests → PASS; typecheck van beide apps.

  Lokaal volledige proef:
  - een weergave met `?utm_source=linkedin&utm_campaign=test`, dan een contactformulier → de lead toont LinkedIn en de campagne test;
  - zonder eerdere weergave → Onbekend, lead wel bewaard;
  - een handmatige lead met herkomst Beurs → zichtbaar;
  - verwijderen → de gebeurtenis is weg.

  Verwijder alle testleads.
- [ ] **Step 5:** Commit.

### Task 6: Geplande taken en uptime

**Files:**
- Create: `beheer/supabase/migrations/20261208_04_statistieken_cron.sql` (niet in de lokale databasetest, want die heeft geen `pg_cron`)

**Interfaces:**
- Consumes: `privaat.zout_wisselen`, `privaat.statistiek_opruimen`, `public.statistiek_instellingen.health_url`, `public.uptime_controles` (Task 2).
- Produces:
  - `create extension if not exists pg_cron` en `pg_net`;
  - `privaat.uptime_starten()` (een `net.http_get` op `health_url` met timeout 10 s, niets als die leeg is);
  - `privaat.uptime_verwerken()` (leest `net._http_response` van de vorige ronde en schrijft `uptime_controles`: ok bij status 200, een time-out telt als niet ok);
  - drie jobs: `statistiek-zout` om `5 23 * * *` UTC (net na middernacht in Brussel in de winter; vrij te kiezen zolang de wissel na de Brusselse middernacht valt), `statistiek-opruimen` om `20 3 * * *`, `statistiek-uptime` om `*/5 * * * *` (eerst verwerken, dan starten).

- [ ] **Step 1:** Zet met de Supabase-MCP (`apply_migration`) eerst Task 2 en daarna deze migratie op productie. Zet `health_url` voorlopig op `https://specified-website.vercel.app/api/health`, na de livegang op `https://specified.be/api/health` (noteer dat in de open punten van het draaiboek).
- [ ] **Step 2:** Verifieer met `execute_sql`:
  - `select jobname, schedule from cron.job` toont de drie jobs;
  - na 10 minuten staan er minstens 2 rijen in `uptime_controles` met `ok = true`;
  - `get_advisors` (security) geeft geen nieuwe meldingen voor deze tabellen.
- [ ] **Step 3:** Commit (migratiebestand, draaiboek).

### Task 7: Pagina Statistieken met tabblad Bezoekers en tegel op het overzicht

**Files:**
- Create: `beheer/app/(beheer)/statistieken/page.tsx`, `beheer/app/(beheer)/statistieken/loading.tsx`, `beheer/lib/statistiek/data.ts`, `beheer/components/statistiek/Lijngrafiek.tsx`, `beheer/components/statistiek/Staven.tsx`, `beheer/components/statistiek/Kerncijfer.tsx`, `beheer/components/statistiek/Toptabel.tsx`
- Modify: `beheer/lib/menu.ts` (icoon `"statistieken"`, link `{ href: "/statistieken", label: "Statistieken", icoon: "statistieken", alleenBeheerder: true }` in groep Start), het icoon in `RailMenu`, het zoekpalet, `beheer/app/(beheer)/page.tsx` (tegel "Bezoekers deze week", alleen voor beheerders)

**Interfaces:**
- Consumes: `periodeVan`, `deel`, `KANAAL_LABEL` (Task 1); de `stat_*`-functies (Task 2).
- Produces:
  - `haalOverzicht(p: Periode): Promise<{ reeks: Dag[]; vorige: Totalen; huidige: Totalen }>` met `type Dag = { dag: string; bezoekers: number; weergaven: number; nieuweLeads: number }` en `type Totalen = { bezoekers: number; weergaven: number; bedrijfsleads: number; kandidaten: number }`
  - `haalToppen(p: Periode, dimensie: "pad" | "kanaal" | "verwijzer" | "utm_campaign" | "toestel" | "land" | "taal")` en `haalKlikken(p)`
  - De URL-parameters `?periode=7d|30d|90d|12m&tab=bezoekers|vacatures|leads|google|snelheid`. De pagina geeft 404 voor wie geen beheerder is (zelfde controle als de leadspagina's).
  - `<Lijngrafiek reeks punten>` in SVG, met een tooltip per dag en een verborgen tabel als alternatief.

- [ ] **Step 1:** Lees de dataviz-skill en `beheer/app/globals.css` (tokens, `.cijfer-groot`, de intro-animaties).
- [ ] **Step 2:** Bouw de pagina met:
  - de periodeknoppen (segmentknoppen zoals bij taal en toestel);
  - vier kerncijfers met het verschil tegenover de vorige periode (`deel` null → "nieuw" in plaats van een percentage);
  - de lijngrafiek;
  - op het tabblad Bezoekers: toppagina's, kanalen, verwijzers, campagnes, toestel, land, NL/EN en klikken.

  Lege toestand vóór de livegang: "De meting start zodra de website op specified.be staat."
- [ ] **Step 3:** Verifieer lokaal met tijdelijke testrijen (achteraf wissen):
  - licht en donker, 1440 en 390 px, geen horizontale overflow;
  - een redacteur krijgt 404;
  - de periodekeuze blijft na verversen;
  - `npm run typecheck` en `npm run build` in `beheer` slagen.
- [ ] **Step 4:** Commit.

### Task 8: Tabbladen Vacatures en Leads

**Files:**
- Modify: `beheer/app/(beheer)/statistieken/page.tsx`, `beheer/lib/statistiek/data.ts`
- Create: `beheer/components/statistiek/Vacaturetabel.tsx`

**Interfaces:**
- Consumes: `stat_vacatures`, `stat_leads`, `stat_uitkomst` (Task 2); `deel` (Task 1); `BRONNEN`, `HERKOMST_HANDMATIG` (Task 5).
- Produces: `haalVacatures(p)`, `haalLeads(p, dimensie)`, `haalUitkomst(p)`.

- [ ] **Step 1:** Op het tabblad Vacatures komt een tabel met deze kolommen: vacature, bekeken, sollicitaties via de website, conversie (`deel`, "–" bij null), zelf of Bullhorn, en het belangrijkste kanaal. Ingevulde vacatures staan apart, alles is sorteerbaar en de titel linkt naar de vacature in het beheer.
- [ ] **Step 2:** Het tabblad Leads toont:
  - nieuwe leads per bron (Website, Zelf toegevoegd, Bullhorn), per formulier, per herkomstantwoord en per kanaal en campagne, steeds gesplitst in bedrijven en kandidaten;
  - per pipeline het aantal gewonnen of geplaatst, het aandeel en de gemiddelde doorlooptijd in dagen;
  - de campagnes die tot een plaatsing of een gewonnen klant leidden.
- [ ] **Step 3:** Verifieer lokaal met testleads (achteraf wissen): een vacature zonder bezoekers toont "–", geen `NaN`. Draai daarna typecheck en build.
- [ ] **Step 4:** Commit.

### Task 9: Tabbladen Google en Snelheid en uptime

**Files:**
- Create: `beheer/lib/statistiek/google.ts`
- Modify: `beheer/lib/seo/onderzoek.ts` (exporteer de bestaande helper die een Google-toegangstoken maakt, als die nog niet geëxporteerd is), `beheer/app/(beheer)/statistieken/page.tsx`, `beheer/lib/statistiek/data.ts`

**Interfaces:**
- Consumes: `seoConfig()` (`beheer/lib/seo/config.ts`), `providerJson`, `stat_vitals`, `stat_uptime`, `stat_storingen`.
- Produces:
  - `haalGoogle(p: Periode): Promise<{ gekoppeld: false } | { gekoppeld: true; totaal: { klikken: number; vertoningen: number; ctr: number; positie: number }; zoektermen: Rij[]; paginas: Rij[] }>`. Dat is een Search Console `searchAnalytics/query` met `country = bel`, gecachet met `unstable_cache` of de cache-API van Next 16 (zes uur, sleutel periode).
  - `haalVitals(p)` en `haalUptime(p)`.

- [ ] **Step 1:** Op het tabblad Google staan de totalen en de top 25 zoektermen en pagina's. Zonder koppeling: "Wordt gekoppeld na de livegang op specified.be."
- [ ] **Step 2:** Op het tabblad Snelheid en uptime staat per pagina en toestel de p75 van LCP, INP en CLS, met een label in Google-grenzen:
  - LCP 2,5 en 4 s;
  - INP 200 en 500 ms;
  - CLS 0,1 en 0,25.

  Daaronder de uptime in procent, de gemiddelde antwoordtijd en een lijst van storingen.
- [ ] **Step 3:** Verifieer lokaal: zonder `SEO_GSC_*` de lege toestand; de uptime toont de echte productierijen. Draai daarna typecheck en build.
- [ ] **Step 4:** Commit.

### Task 10: Link delen met UTM

**Files:**
- Create: `beheer/components/LinkDelen.tsx`
- Modify: `beheer/app/(beheer)/vacatures/[id]/page.tsx`, `beheer/app/(beheer)/blog/[id]/page.tsx`

**Interfaces:**
- Consumes: `utmLink`, `UTM_DOELEN` (Task 1); `WEBSITE_URL` of het websiteadres zoals `beheer/lib/website.ts` het gebruikt.
- Produces: `<LinkDelen pad="/vacatures/<slug>" campagne="<slug>" />`, een knop die een menu met de acht doelen opent. Een keuze kopieert de link naar het klembord met een bevestiging (vinkje, zoals bij opslaan). Bij QR wordt het een gekopieerde link met `utm_source=qr`; een QR-afbeelding valt buiten deze ronde.

- [ ] **Step 1:** Bouw het menu met de componenten en tokens van het beheer. Het werkt met het toetsenbord en de klikdoelen zijn minstens 44 px.
- [ ] **Step 2:** Verifieer in de browser: LinkedIn bij een vacature kopieert `…/vacatures/<slug>?utm_source=linkedin&utm_medium=social&utm_campaign=<slug>`. Concepten zonder slug tonen de knop niet.
- [ ] **Step 3:** Commit.

### Task 11: Teksten, uitsluitknop, livegang en draaiboek

**Files:**
- Modify: de cookie- en privacypagina's (NL en EN, bron via `app/[taal]/cookies/page.tsx` en de privacypagina), `beheer/app/(beheer)/account/page.tsx` (knop "Dit toestel niet meetellen" die `${WEBSITE_URL}/niet-meten` opent), `DRAAIBOEK.md` (deel 3 Meting, deel 4 Statistieken, beslissingen, open punten), `beheer/README.md` (omgevingsvariabelen)

- [ ] **Step 1: Teksten.** Op de cookie- en privacypagina's komt een nieuw blok "Bezoekersstatistieken zonder cookies" (EN: "Visitor statistics without cookies"). Het zegt:
  - wat er gemeten wordt;
  - dat er geen cookies en geen IP-adressen bewaard worden;
  - dat er een dagcode is die elke dag verandert;
  - dat het 13 maanden bewaard wordt;
  - wat het doel is;
  - dat de gegevens bij Supabase in de EU (Frankfurt) staan;
  - dat bij een verstuurd formulier de herkomst van het bezoek bij de aanvraag komt en de bewaartermijn van de lead volgt.

  De bestaande teksten over Vercel Analytics blijven staan. De banner belooft nergens dat er zonder toestemming niets gemeten wordt: lees de bannertekst na en pas ze alleen aan als ze dat wel zegt. Leg die wijziging dan eerst aan Sam voor.
- [ ] **Step 2: Omgevingsvariabelen.**
  - Genereer `METING_GEHEIM` met `openssl rand -hex 32`. Vraag Sam het als Sensitive te zetten in beide Vercel-projecten (website en specified-beheer, Production). Zet het niet zelf in een bestand of commit.
  - Zet `METING_HOSTS` in het beheer en `NEXT_PUBLIC_METING_HOSTS` in de website op `specified.be,www.specified.be`. Voeg tijdelijk `specified-website.vercel.app` toe voor de proef op productie, en haal het daarna weer weg, zodat de proef de cijfers niet vervuilt. Wis de testrijen.
- [ ] **Step 3: Deploy en controle.**
  - Push naar main en wacht op beide deploys.
  - Op productie: een bezoek met UTM geeft een rij, en een formulier geeft een lead met herkomst (daarna de testlead verwijderen).
  - De pagina Statistieken toont dat, ingelogd als beheerder.
  - PageSpeed mobiel op home en blog blijft 95 tot 100.
- [ ] **Step 4: Draaiboek en commit.**
  - Werk het draaiboek bij.
  - Open punten na de livegang: `health_url` naar `specified.be`, Search Console koppelen, `vercel.app` uit `METING_HOSTS`.
  - Draai `scripts/draaiboek-bijwerken.sh` en commit met `DRAAIBOEK.md` erbij.
