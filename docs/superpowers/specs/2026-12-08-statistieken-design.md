# Statistieken in het beheer (ontwerp, 2026-12-08)

## Waarom

Tom Wijdooghe (Specified) vroeg op 2026-12-08 waar hij in het beheer kan zien hoeveel bezoekers de website had. Sam wil meer dan een bezoekersteller: alles wat voor Specified telt meetbaar maken, in grafieken en tabellen, in het beheer zelf. "Relevant" betekent hier: helpt Specified beslissen waar vacatures, blogs en tijd naartoe gaan, en tonen wat de website oplevert aan leads en plaatsingen.

## Doelen

- Een pagina **Statistieken** in het beheer met bezoekers, vacatures, leads, Google en snelheid/uptime, per periode en met vergelijking met de vorige periode.
- **Alle bezoekers tellen**, zonder cookies en zonder IP-adressen te bewaren (keuze Sam: aanpak A).
- **Alle leads tellen**, ongeacht hoe ze binnenkomen: websiteformulieren, zelf toegevoegd in het beheer, en later via Bullhorn.
- Per vacature zien hoeveel mensen ze bekeken en hoeveel er solliciteerden.
- Historiek die blijft staan, ook nadat kandidaten na 24 maanden automatisch verwijderd worden.

## Geen doelen

- Geen GA4, geen Vercel Analytics-cijfers in het beheer, geen nieuwe scripts van derden.
- Vercel Analytics, Speed Insights en de cookiebanner blijven zoals ze zijn (keuze Sam, 2026-12-08). De eigen meting staat daar los van en telt ook wie "Enkel noodzakelijke" kiest. De cookie- en privacypagina's beschrijven beide.
- De oude GA4-property van de huidige WordPress-site (`GT-KTRG52W6`, eigenaar onbekend) wordt niet ingelezen of overgezet.
- Geen individuele bezoekerstrajecten, geen opnames, geen heatmaps.
- Geen meldingen per mail of sms bij storingen (kan later, los van dit werk).
- Geen export naar Excel of pdf in deze ronde.

## Anti-doelen (dan is het mislukt, ook als het werkt)

- Het team, het beheer of bots tellen mee, zodat de cijfers op een lege site toch "bezoekers" tonen.
- De meting maakt de website trager (PageSpeed mobiel moet 95 tot 100 blijven) of breekt de CSP.
- Iemand buiten de beheerders ziet de cijfers, of er komen persoonsgegevens in de meting (IP, volledige user agent, e-mail, querystrings met namen).
- Grafieken van vorig jaar lopen leeg doordat leads verwijderd worden.
- Wie de site opent zonder cookies te aanvaarden, wordt niet geteld (dan zitten we terug bij het probleem van B en C).

## Beperkingen en context

- Website en beheer staan in één repository (`steylvisuals96-creator/specified-website`, publiek: geen beveiligingsdetails of geheimen in de documentatie). Website in de hoofdmap, beheer in `beheer/`. Rechtstreeks naar `main` pushen. `DRAAIBOEK.md` bijwerken en `scripts/draaiboek-bijwerken.sh` draaien in dezelfde commit.
- Data in Supabase (schema `public` met RLS), geen Payload. Rollen: `privaat.is_beheerder()` zoals bij de leads.
- De nieuwe site is nog niet live. Ze staat op `specified-website.vercel.app` met `noindex`; de domeinverhuizing naar `specified.be` is gepland in december 2026 of januari 2027. Echte cijfers beginnen pas dan.
- Cookiebanner: Vercel Analytics en Speed Insights laden vandaag pas na "Aanvaarden" (`components/AnalyticsGate.tsx`, `lib/consent.ts`).
- Het beheer laadt de website in frames (live editor, revisietool, cachebreker `?v=`) en in een eigen tabblad (revisievenster, `components/RevisieModus.tsx`).
- Leads (`public.leads`, migratie `20261206_01`): `soort` bedrijf of kandidaat, `bron` contact/aanvraag/sollicitatie/open/handmatig, `fase` per pipeline, `vacature` als tekst, `velden` jsonb met onder meer `herkomst` ("Hoe ben je bij ons terechtgekomen?"), `extern_bron` ('bullhorn') en `extern_id`. Fasewijzigingen staan met tijdstip in `lead_activiteiten`. Kandidaten zonder activiteit worden na 24 maanden verwijderd (cron `/api/cron/leads`).
- Search Console is al voorzien voor de SEO-bot (`SEO_GSC_*`, `beheer/lib/seo/`), maar wordt pas na de livegang ingesteld.
- Het Vercel-abonnement is niet bevestigd. Op Hobby kan een Vercel Cron maar één keer per dag lopen. Daarom gaat wat vaker moet lopen via `pg_cron` in Supabase.
- Engelse tekst op de website in Amerikaans Engels.

## Aanpakken (gekozen: A)

| | Aanpak | Voor | Tegen |
|---|---|---|---|
| **A (gekozen)** | Eigen meting zonder cookies in Supabase, plus leads, plus Search Console | Telt elke bezoeker; alles in het beheer; geen extern script; koppelt bezoeken aan sollicitaties per vacature | Zelf bouwen en onderhouden; de juridische afweging (meten zonder toestemming) ligt bij Sam |
| B | Vercel Web Analytics via de API in het beheer tonen | Snel gebouwd | Telt alleen wie cookies aanvaardt; bewaartermijn hangt af van het Vercel-abonnement |
| C | GA4 met de Data API | Bekend; de oude historiek zou kunnen blijven | Toestemming nodig, dus onvolledig; Google-account op naam van Specified nodig; zwaarder script |

Sam koos A op 2026-12-08 en bevestigde de opbouw hieronder ("Klopt, ga verder").

## Ontwerp

### 1. Meting op de website

- Een kleine clientcomponent in de layout stuurt bij elke paginaweergave een melding via `navigator.sendBeacon` (met `fetch keepalive` als terugval) naar een route op hetzelfde domein. Paginawissels binnen de app tellen ook (op basis van een padwijziging, niet van prefetch). Het script van derden is er niet; de CSP blijft gelijk (`connect-src 'self'`).
- **Per weergave bewaard:** tijdstip, pad zonder querystring (wel `utm_source`, `utm_medium` en `utm_campaign` apart), taal (nl/en uit het pad), host van de verwijzer (alleen de host, niet de volledige URL), kanaal (zie 3), soort toestel (mobiel/tablet/desktop, afgeleid op de server), land (Vercel-header `x-vercel-ip-country`) en de bezoekerscode van de dag.
- **Bezoekerscode van de dag:** de server berekent een hash van een dagzout, IP-adres, user agent en host. Het zout staat in de database, wisselt elke nacht (Europe/Brussels) en het oude zout wordt gewist. IP-adres en user agent worden nooit bewaard. Zo zijn bezoekers per dag te tellen, maar niet over dagen heen te volgen.
- **Gebeurtenissen:** klik op telefoon, e-mail en LinkedIn, klik op "Solliciteer" en op de knoppen naar de formulieren, en een verstuurd formulier (ter controle naast de leads). Met het pad erbij.
- **Snelheid:** Core Web Vitals (LCP, INP, CLS, plus TTFB) via `useReportWebVitals`, in dezelfde meting, voor alle bezoekers.
- **Niet meten:**
  - in een frame (`window.self !== window.top`) of in het revisietabblad van het beheer;
  - op andere hosts dan de ingestelde productiehosts (standaard `specified.be` en `www.specified.be`; een omgevingsvariabele laat ook een testhost toe om vóór de livegang te testen);
  - bij bots: `navigator.webdriver`, bekende botnamen in de user agent (op de server), en verzoeken zonder JavaScript;
  - op toestellen van het team: een knop "Dit toestel niet meetellen" in het beheer opent een adres op de website dat dit in `localStorage` vastlegt, met een knop om het ongedaan te maken. Geen cookie.
- **Opslaan:** de website-route schrijft niet rechtstreeks met een publieke sleutel naar een tabel. Er is geen schrijfpad naar de meting dat de server van de website overslaat. De route beperkt de grootte, controleert de origin, heeft een eenvoudige limiet per bezoekerscode en antwoordt meteen met 204 (opslaan na het antwoord met `after()`).

### 2. Leads, uit elke bron

- Bron voor de statistieken, afgeleid per lead:
  - **Website**: `bron` is contact, aanvraag, sollicitatie of open (het formulier zegt welk);
  - **Bullhorn**: `bron = 'handmatig'` en `extern_bron = 'bullhorn'`;
  - **Zelf toegevoegd**: `bron = 'handmatig'` zonder externe bron.
  Een websitelead die later aan Bullhorn gekoppeld wordt, blijft "Website". De Bullhorn-koppeling zelf is nog niet gebouwd; zodra ze leads aanmaakt, verschijnen ze vanzelf onder Bullhorn.
- Getoond: nieuwe leads per periode, per pipeline (bedrijven en kandidaten), per bron en per formulier, per vacature, en volgens "Hoe ben je bij ons terechtgekomen?". Uitkomsten: aantal gewonnen klanten en plaatsingen, het aandeel van de afgesloten leads, en de gemiddelde doorlooptijd van nieuw tot gewonnen of geplaatst (uit `lead_activiteiten`).
- **Sollicitaties per vacature koppelen:** de website stuurt voortaan ook de slug van de vacature mee en het beheer bewaart die bij de lead (nieuwe kolom). Bestaande leads worden zo goed mogelijk op titel gekoppeld.
- **Historiek bewaren (keuze Claude, na nalezing):** geen nachtelijke momentopname maar een anoniem gebeurtenissenlog, gevuld door triggers op `leads`:
  - bij een nieuwe lead een gebeurtenis "nieuw" (dag, pipeline, bron voor de statistieken, formulier, vacatureslug, herkomstantwoord, taal);
  - bij een fase naar gewonnen of geplaatst een gebeurtenis "gewonnen" of "geplaatst" met de doorlooptijd in dagen; gaat de fase daarna terug, dan verdwijnt die gebeurtenis weer.
  Er staan geen naam, e-mail of andere persoonsgegevens in. Elke gebeurtenis houdt een verwijzing naar de lead met `on delete set null`. **Verwijdert een beheerder een lead met de hand** (spam, test, vraag om gewist te worden), dan verdwijnen ook haar gebeurtenissen. **Verwijdert de bewaarcron een kandidaat na 24 maanden**, dan blijven de gebeurtenissen staan zonder verwijzing. Zo blijven de grafieken van vorig jaar kloppen. Een correctie van bron of vacature werkt door in de gebeurtenissen zolang de lead bestaat.
- **Wanneer telt iets:** een nieuwe lead telt op de dag dat ze ontstond, een winst of plaatsing op de dag dat ze gebeurde. "Aandeel" is het aantal gewonnen of geplaatst gedeeld door het aantal afgesloten leads in dezelfde periode.
- **Datum van ontstaan (keuze Claude):** een nieuwe kolom `ontstaan_op` op `leads`, standaard gelijk aan `aangemaakt`. De Bullhorn-koppeling vult er later de aanmaakdatum uit Bullhorn in, zodat een eerste import geen piek op de importdag geeft. Hoe oude Bullhorn-records meetellen, beslist het ontwerp van die koppeling.

### 2b. Herkomst per lead (wens Sam, 2026-12-08)

Sam wil per lead zien waar ze vandaan komt. Drie lagen:

- **Websiteleads, automatisch en zonder cookies:** de formulierroute berekent dezelfde bezoekerscode van de dag als de meting (zout, IP, user agent en host). Ze zoekt daarmee de eerste weergave van die bezoeker op die dag op. Het kanaal, `utm_source`, `utm_medium` en `utm_campaign`, de verwijzer en de landingspagina van die weergave gaan mee naar de lead, in nieuwe kolommen. Op het toestel wordt niets bewaard. Grenzen: alleen binnen dezelfde dag, en alleen als het bezoek gemeten is. Lukt het niet, dan wordt de herkomst "Onbekend". Het antwoord op "Hoe ben je bij ons terechtgekomen?" staat er apart naast.
- **Zelf toegevoegde leads:** het formulier "Lead toevoegen" in het beheer krijgt een keuzelijst voor de herkomst: LinkedIn, netwerk of doorverwijzing, beurs of event, telefoon, vacaturesite, andere. Bullhorn-leads nemen later de bron uit Bullhorn over.
- **Links met UTM aanmaken:** bij elke vacature en elk blogartikel in het beheer staat een knop "Link delen". Die maakt een link met de juiste UTM voor LinkedIn, Indeed, StepStone, Jobat, VDAB, mail, een nieuwsbrief of een QR-code (vaste `utm_source` en `utm_medium`, de slug als `utm_campaign`) en kopieert ze. Zo is de herkomst overal hetzelfde ingevuld.

Op de leaddetail staat een blok "Herkomst". Het tabblad Leads in Statistieken toont leads per kanaal en per campagne, en welke campagnes tot een plaatsing of gewonnen klant leidden.

### 3. Kanalen

Indeling van de herkomst van bezoeken: **Google** (en andere zoekmachines), **LinkedIn**, **Vacaturesites** (lijst van hosts, onder meer Indeed, StepStone, Jobat, VDAB), **Campagne** (met `utm_*`; de bron uit de UTM wint van de verwijzer), **Rechtstreeks** (geen verwijzer) en **Andere sites**. De lijst van hosts staat in één bestand en wordt getest.

### 4. Uptime

`pg_cron` met `pg_net` in Supabase vraagt elke vijf minuten `/api/health` op productie op en bewaart status en antwoordtijd. Zo staat de controle buiten Vercel en hangt ze niet af van het Vercel-abonnement. Getoond: uptime in procent over de periode, gemiddelde antwoordtijd en een lijst van storingen (begin, einde, duur).

### 5. Search Console

Op het tabblad Google: klikken, vertoningen, CTR en gemiddelde positie over de periode, de belangrijkste zoektermen en pagina's, alleen voor België. Live opgehaald met de bestaande koppeling van de SEO-bot, met cache (bijvoorbeeld zes uur). Zonder koppeling een duidelijke lege toestand: "Wordt gekoppeld na de livegang op specified.be".

### 6. De pagina Statistieken

- Menu: onder **Start**, naast Overzicht, alleen voor beheerders (`alleenBeheerder`). Ook in het zoekpalet.
- Bovenaan: periodekeuze 7 d, 30 d (standaard), 90 d of 12 m, vergeleken met de vorige periode van dezelfde lengte. De keuze staat in de URL. Dagen lopen in Belgische tijd.
- Kerncijfers (keuze Claude, na nalezing): **bezoekers** (som van de unieke bezoekers per dag, door de dagcode), **weergaven**, **nieuwe bedrijfsleads** en **nieuwe kandidaten**, elk uit alle bronnen, zodat ze niet overlappen. Telkens met het verschil tegenover de vorige periode. Daaronder een lijngrafiek van bezoekers per dag met de nieuwe leads als punten.
- **Conversie per vacature** = kandidaten met die vacature die via het websiteformulier solliciteerden, gedeeld door de unieke bezoekers van die vacaturepagina. Zelf toegevoegde en Bullhorn-kandidaten voor de vacature staan er als aparte kolom naast, maar tellen niet mee in de conversie.
- Tabbladen:
  - **Bezoekers**: top pagina's, kanalen, verwijzers, campagnes, toestel, land, NL/EN, klikken op contact en sollicitatieknoppen;
  - **Vacatures**: per vacature bekeken (unieke bezoekers), sollicitaties, conversie en belangrijkste kanaal; ingevulde vacatures apart;
  - **Leads**: per bron, per formulier, per herkomstantwoord, pipeline-uitkomsten en doorlooptijd;
  - **Google**: zie 5;
  - **Snelheid en uptime**: Core Web Vitals op het 75e percentiel per pagina en toestel, met de grenzen van Google (goed, verbeteren, slecht), en de uptime uit 4.
- Op het Overzicht een kleine tegel "Bezoekers deze week" die naar Statistieken linkt.
- Lege toestanden overal: vóór de livegang zegt de pagina dat de meting start op specified.be.
- Stijl: zoals de rest van het beheer (dashboardkit, panelen van 14 px, Plex Mono-etiketten, `.cijfer-groot`, licht en donker, intro-animaties van de bestaande CSS). Grafieken in eigen SVG zonder nieuwe bibliotheek. Ze volgen de dataviz-skill: toegankelijke kleuren in beide thema's, een tooltip met de exacte waarde en een tabel als alternatief.

### 7. Database en toegang

- Nieuwe tabellen voor weergaven, gebeurtenissen, web vitals, het dagzout, uptimecontroles en dagtellingen (leads en verkeer), allemaal met RLS: lezen alleen voor beheerders, schrijven alleen via de server of `pg_cron`. Het dagzout is voor niemand leesbaar buiten de functie die hasht.
- Aggregaties via SQL-functies of views (per dag, per pagina, per kanaal), zodat het beheer geen ruwe rijen ophaalt.
- **Bewaartermijn:** ruwe weergaven, gebeurtenissen en vitals 13 maanden, daarna alleen de dagtellingen. Uptimecontroles 13 maanden. Een nachtelijke `pg_cron`-taak ruimt op.
- Indexen op tijdstip en pad. Het volume is klein (enkele duizenden weergaven per maand verwacht).

### 8. Privacy en teksten

- `/cookies` en `/privacy` (NL en EN) beschrijven de meting: wat er gemeten wordt, dat er geen cookies of IP-adressen bewaard worden, de dagcode, de bewaartermijn, het doel en dat de gegevens in Supabase in de EU staan.
- Ze vermelden ook dat bij een verstuurd formulier de herkomst van het bezoek (kanaal, campagne, landingspagina) bij de aanvraag bewaard wordt. Zodra die bij een naam hoort, zijn het persoonsgegevens en volgen ze de bewaartermijn van de lead.
- De cookiebanner blijft. Ze gaat alleen over Vercel Analytics en Speed Insights; de tekst mag niet beweren dat er zonder toestemming niets gemeten wordt.
- De juridische afweging om zonder toestemming te meten is de keuze van Sam en Specified. Dit ontwerp doet geen juridische uitspraak.

## Aan de bouwer overgelaten

- De exacte tabel- en functienamen, de opbouw van de migratie(s) en de manier waarop de website-route naar Supabase schrijft (binnen de regel dat er geen openbaar schrijfpad is).
- De precieze lijst van bot- en vacaturesitehosts.
- De vorm van de grafieken binnen de stijl van het beheer.
- Tests: unit tests voor kanaalindeling, bot- en frame-uitsluiting en de periodeberekening; databasetests voor RLS (anoniem kan niets lezen of schrijven, redacteur niets lezen, beheerder alleen lezen), naar het voorbeeld van `beheer/scripts/test-revisies.sh`; een lokale proef in de browser met een testhost; PageSpeed na de deploy.
