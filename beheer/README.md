# Beheer van Specified

De nieuwe back-end van de Specified-website: rechtstreeks op Supabase (database, login, tweestapslogin) en Cloudflare R2 (beelden), zonder Payload. Draait naast de oude CMS in `cms/` tot de overstap; de website kiest met één omgevingsvariabele waar ze uit leest.

Look: de opbouw van de SteylVisuals-studio (matglas, trage gloed, glans onder de muis, glijdend blokje in de zijbalk, tabbalk op de telefoon) in de huisstijl van Specified (grafiet, limoen, Bebas Neue, Instrument Serif Italic, IBM Plex Sans, radius 2px, tekenraster en maatlijnen).

## Wat erin zit

| Onderdeel | Wie | Opmerking |
|---|---|---|
| Overzicht | iedereen | open vacatures, wat nog ontbreekt, artikels, laatste wijzigingen (beheerder) |
| Vacatures | iedereen | alle velden van de vacaturepagina; salaris in een aparte, afgeschermde tabel |
| SEO-bot | beheerder | Search Console, vakbronnen, metadata en AI-blogconcepten |
| Blog | iedereen | tekstverwerker (Tiptap), cover uit media of extern, live voorbeeld (op brede schermen) |
| Team | iedereen | met live voorbeeld van de teamsectie |
| Media | iedereen | upload naar R2 (privé), browser verkleint vooraf, echte bestandscontrole op de server |
| Homepage | beheerder | velden links, website rechts; het voorbeeld scrollt naar het veld waarin je typt en zet er een kader om |
| Gebruikers | beheerder | account aanmaken met een uitnodigingslink die je zelf bezorgt; nieuwe inloglink bij een vergeten wachtwoord |
| Revisies | iedereen | feedback per pagina, auteur, toestel, reacties en historiek; status en prioriteit opvolgen door beheerders |
| Logboek | beheerder | wie wijzigde wat, bijgehouden door een trigger in de database |
| Account | iedereen | naam, wachtwoord, tweestapslogin (authenticator-app) |

Niet meegenomen (bewust): het recruitment-CRM uit de oude CMS (kandidaten, bedrijven, sollicitaties, pipeline, agenda, inkomende mail). Die tabellen blijven onaangeroerd in het schema `payload`.

## Beveiliging in lagen

1. `proxy.ts`: zonder (volledige) login naar `/login`; met tweestapslogin eerst de code.
2. Elke pagina en actie controleert zelf de sessie en rol (`lib/sessie.ts`).
3. RLS in de database (`supabase/migrations/`): alles loopt als de ingelogde gebruiker; een account zonder profiel kan niets. De geheime sleutel wordt gebruikt voor gebruikersbeheer en de SEO-bot, na controle van de beheerrol of het cron-geheim.
4. Opgemaakte tekst wordt op de server opnieuw opgebouwd uit een vaste lijst (`lib/richtekst.ts`); de website rendert met dezelfde lijst.
5. Uploads: alleen vanaf het eigen domein, ingelogd, max 4 MB, type uit de eerste bytes (geen SVG).
6. Headers: CSP, HSTS, geen frames (behalve het websitevoorbeeld), `noindex`.

Rollen: `creator` (SteylVisuals, onzichtbaar voor de klant), `beheerder`, `redacteur`. Gebruikers, homepage en seizoensthema alleen voor beheerder en creator.

## Database

Schema `public` in het Supabase-project `specified-cms` (ref `htkcrkafetzbnpznektz`). Migraties in `supabase/migrations/`, op 2026-11-15 toegepast:

- `20261115_01_beheer_schema.sql`: tabellen, RLS, logboek-trigger.
- `20261115_02_inhoud_uit_payload.sql`: inhoud gekopieerd uit `payload` (5 vacatures, 3 artikels, homepage-teksten). Lexical omgezet naar Tiptap.
- `20261115_03_rolfuncties_naar_privaat.sql`: hulpfuncties uit de publieke API.
- `20261115_04_paginateksten.sql`: teksten voor de doorklikpagina’s.
- `20261115_05_seizoensthema.sql`: één publieke thema-instelling; wijzigingen alleen voor beheerders, met logboek.

Getest met rolscenario's in SQL: anoniem, account zonder profiel, redacteur, beheerder, creator (13 van 13 zoals bedoeld).

## Lokaal draaien

```bash
cd beheer
cp .env.example .env.local   # en invullen
npm install
npm run gebruiker:maken      # eerste account (vraagt naam, e-mail, rol, wachtwoord)
npm run dev                  # http://localhost:3004
```

Voor het live voorbeeld draait de website ernaast (`NEXT_PUBLIC_WEBSITE_URL`), met in haar `.env.local` `NEXT_PUBLIC_BEHEER_URL=http://localhost:3004`.

## Overstap (nog te doen)

1. ~~Vercel-project `specified-beheer`~~: aangemaakt op 2026-11-15 (root directory `beheer`, functies in `fra1`, variabelen gezet). Live op `https://specified-beheer.vercel.app`.
2. In Supabase: Authentication > Sign In / Providers > nieuwe registraties uitzetten (accounts komen alleen via het beheer of het script).
3. ~~Accounts aanmaken~~: Sam (creator, script) en Simon (beheerder, 2026-11-22). Collega van Simon volgt via Gebruikers.
4. Website (Vercel): `NEXT_PUBLIC_DATABRON=supabase`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_BEHEER_URL`, `VERVERS_GEHEIM`. Terug naar de oude CMS: `NEXT_PUBLIC_DATABRON` weghalen.
5. Na een paar weken zonder problemen: `cms/` en het schema `payload` opruimen.


## SEO-bot in gebruik nemen

De bot verwerkt één ronde per week op maandag om 07.00 UTC (08.00 in de winter en 09.00 in de zomer in België). Resultaten staan in **Beheer > SEO-bot**. De bot leest 28 dagen afgewerkte Belgische zoekdata, zoekt per ronde maximaal drie keer via Parallel Search in Vercel AI Gateway bij vakorganisaties, en laat een model via dezelfde gateway maximaal drie metadatawijzigingen en één blogconcept uitwerken. De bronnen komen rechtstreeks uit de zoekresultaten, nooit uit tekst van het model. Een blogconcept heeft bronnen van minstens twee organisaties. Beheerders kunnen voorstellen vergelijken, toepassen en verwerpen. Automatische metadata volgt dezelfde checks en wacht vier weken na de vorige aanpassing aan een pagina. Blogconcepten worden gepubliceerd vanuit de gewone blogeditor.

1. De migratie `supabase/migrations/20261115_06_seo_bot.sql` is op 2026-11-16 uitgevoerd op het bestaande Supabase-productieproject. Voer ze ook uit bij een nieuwe installatie.
2. Activeer de Search Console API in een Google Cloud-project. Maak een serviceaccount en geef het leestoegang tot de juiste property in Search Console. Zet in het Vercel-project **specified-beheer** de waarden `SEO_GSC_CLIENT_EMAIL`, `SEO_GSC_PRIVATE_KEY` en `SEO_GSC_PROPERTY` (bijvoorbeeld `sc-domain:specified.be`). Zet `SEO_SITE_URL` op de canonieke origin van de nieuwe publieke site na livegang (bijvoorbeeld `https://specified.be`). Alleen URL's op die origin worden meegenomen voor metadata.
3. Zet in dezelfde Vercel-omgeving `CRON_SECRET` (genereer met `openssl rand -hex 32`, Sensitive). Zoeken, schrijven en beeld lopen via Vercel AI Gateway, zoals het vertalen: op Vercel is daarvoor geen sleutel nodig (OIDC-token van het project), lokaal `AI_GATEWAY_API_KEY`. Het tekstmodel volgt de modelrij van het vertalen (`VERTAAL_MODEL`, daarna Sonnet 5.5, Gemini, GPT). De website leest de toegepaste metadata via haar bestaande Supabase-configuratie.
4. Na akkoord op verbruik, zet `SEO_BOT_ENABLED=1` in **Production** en doe een herdeploy. Zet `SEO_BOT_IMAGES=1` voor maximaal één AI-cover per concept via R2. Zet `SEO_BOT_AUTO_METADATA=1` om geldige metadatavoorstellen meteen toe te passen. Beide opties starten uit. Zet `SEO_BOT_ENABLED=0` en herdeploy om nieuwe rondes te pauzeren.
5. Open **SEO-bot > Instellingen en koppelingen** met de rol creator. De statuslabels tonen de aanwezige instellingen. **Controleer website en Google** haalt de homepage en Belgische zoekdata op zonder AI-verbruik of schrijfacties. Het resultaat zegt of Google toegang geeft en hoeveel van de opgevolgde pagina’s de voorsteldrempels halen.
6. Een creator kan een ronde starten vanuit het beheer zodra de bot aanstaat en de site, Google, Gateway en Supabase ingesteld zijn. De actie vraagt akkoord op AI-verbruik voor onderzoek en tekst. Handmatige rondes slaan de cover over en bewaren metadata als voorstel. De cron en de handmatige actie delen dezelfde unieke UTC-week. Ook na een mislukte poging wacht een nieuwe ronde tot de volgende week. Bekijk bij een fout het verslag en de functielogs.

Verbruik per ronde, op het tegoed van AI Gateway: de zoekopdrachten draaien in fast mode en zijn gratis tot 31 januari 2027, daarna $5 per 1.000 (ongeveer $0,015 per ronde); het zoekmodel kost ongeveer $0,004. Eén tekstaanvraag kost enkele dollarcent, en een optionele medium cover van 1536 × 1024 met GPT Image 2 ongeveer $0,04. Zie [AI Gateway web search](https://vercel.com/docs/ai-gateway/models-and-providers/web-search).

## Revisies

Via **Beheer > Revisies** kan elk ingelogd teamlid feedback melden bij een Nederlands of Engels paginapad (eventueel met #sectie), met titel, toelichting, toestel en prioriteit. Het overzicht filtert op status en eigen meldingen en toont 30 meldingen per pagina. De detailpagina heeft een link naar de website, reacties en historiek. Beheerders en de creator wijzigen status (Open, In uitvoering, Klaar om na te kijken, Afgerond) en prioriteit. Reacties en meldingen worden niet verwijderd of achteraf herschreven.

Migratie `20261126_03_revisies.sql` is op 2026-11-26 uitgevoerd op productie. Nieuwe tabellen: `revisies`, `revisie_reacties`, `revisie_activiteiten`. De auteur-ID en naam komen uitsluitend uit de ingelogde gebruiker en diens profiel via databasetriggers; de naam blijft bewaard als een account later verdwijnt. Status- en prioriteitswijzigingen krijgen een eigen auteur en tijdstip. De database staat geen directe invoer of wijziging van deze auteurs of activiteiten toe. Toegang vraagt een redactieprofiel en aal2, met de bestaande tweestapsfuncties. Anonieme bezoekers krijgen geen toegang. Revisies wijzigen nooit automatisch de publieke website en versturen geen mails.

Gelijktijdig gewijzigde opvolging overschrijft niets: de update controleert het vorige wijzigingsmoment en vraagt bij een conflict om de pagina te vernieuwen.

Testen: `bash scripts/test-revisies.sh` vanuit `beheer/` (Node, PostgreSQL en Python 3). De test maakt een eigen tijdelijke lokale database, simuleert de bestaande Supabase-authfuncties en ruimt die database daarna op. Testdata gaat nooit naar productie. Daarnaast: `npm run typecheck` en `npm run build`.

## Contactdossiers en Outlook

Na migratie `20261208_02_lead_dossier.sql` kunnen beheerders met tweestapsverificatie contactmomenten en privébijlagen toevoegen. Bijlagen (maximaal 4 MB per bestand) gaan onder `lead-bijlage/` naar de bestaande privé-R2-bucket. Bij wissen verdwijnt de downloadlink meteen. De bestaande leadcron ruimt bestanden op via een databasewachtrij, ook na wissen door de bewaartermijn. Stopt een upload halverwege, dan ruimt de cron de onafgewerkte registratie en het eventuele bestand op. WhatsApp kan per lead aan. De knop opent een gesprek in WhatsApp, terwijl je een contactmoment desgewenst handmatig registreert.

Voor automatische weergave van Outlook-mails moet een Microsoft 365-beheerder in de eigen Entra-tenant een app met één tenant registreren:

1. Kies het platform **Web** en gebruik als redirect-URI het vaste beheeradres gevolgd door `/leads/outlook/terug`. Dat adres moet gelijk zijn aan `NEXT_PUBLIC_BEHEER_URL` met dit pad erachter.
2. Geef gedelegeerde toestemmingen `User.Read` en `Mail.Read`. De toepassing vraagt ook `offline_access` voor de koppeling. Gebruik geen toepassingsrechten of `Mail.Send`.
3. Configureer `OUTLOOK_TENANT_ID`, `OUTLOOK_CLIENT_ID`, `OUTLOOK_CLIENT_SECRET`, `OUTLOOK_TOKEN_SLEUTEL` en `OUTLOOK_MAILBOXEN` in Vercel, alleen Production. Zet de exacte zakelijke adressen van Simon en Tom in `OUTLOOK_MAILBOXEN`, gescheiden door komma's. Genereer de vaste tokenencryptiesleutel met `openssl rand -base64 32`. Nieuwe encryptiesleutel betekent opnieuw verbinden.
4. Simon en Tom verbinden elk hun eigen mailbox onder **Leads > Outlook instellen**, vanuit een beheeraccount met hetzelfde zakelijke e-mailadres en tweestapsverificatie. Afhankelijk van de tenantinstellingen moet hun IT-beheerder toestemming verlenen.

Automatische weergave zoekt live naar recente inkomende en uitgaande mails waarin het exacte e-mailadres van de lead rechtstreeks voorkomt. Berichten blijven in Outlook. Gewiste leads worden niet meer opgezocht. Bij loskoppelen wordt de versleutelde ververssleutel uit Specified verwijderd. Een beheerder kan ook gericht een contactmoment registreren of een geëxporteerde .eml als privébijlage toevoegen. De boodschap wordt alleen als platte tekst getoond. Originele Outlook-bijlagen blijven in Outlook tot iemand ze zelf aan het dossier toevoegt.

## Afleverstatus van formuliermails

Bij **Leads > contactfiche > Contactverkeer** staat per ontvanger de laatste status van de interne melding en de bezoekersbevestiging. Beschikbaar voor beheerders met tweestapsverificatie. Resend meldt aflevering aan de ontvangende mailserver. De registratie begint bij nieuwe formulierinzendingen na de koppeling. In productie sinds 10 december 2026, met een live controle voor Simon en Tom.

1. Pas `20261209203036_lead_resend_status.sql` toe in Supabase.
2. Registreer een Resend-webhook naar `https://beheer.specified.be/api/resend/webhook`. Selecteer `email.sent`, `email.delivery_delayed`, `email.delivered`, `email.bounced`, `email.failed`, `email.suppressed` en `email.complained`.
3. Bewaar het Resend-signatuurgeheim in Vercel bij `specified-beheer` onder `RESEND_WEBHOOK_GEHEIM` (Production) en rol het beheer opnieuw uit.

Alleen ondertekende gebeurtenissen met de tags van het Specified-websiteformulier kunnen een status bijwerken. Berichten, onderwerpen en bijlagen worden hier niet gekopieerd. Bij verwijdering van de lead verdwijnen de bijbehorende statussen.

## Statistieken activeren

- Maak één geheim met `openssl rand -hex 32`. Zet dezelfde waarde als gevoelige productievariabele `METING_GEHEIM` in beide Vercel-projecten: `specified-website` en `specified-beheer`.
- De website gebruikt `NEXT_PUBLIC_METING_HOSTS` en het beheer gebruikt `METING_HOSTS`. Beide hebben standaard `specified.be,www.specified.be`. De website stuurt metingen naar het beheer via het bestaande `NEXT_PUBLIC_BEHEER_URL`.
- Controleer na livegang dat een bezoek via een UTM-link in Statistieken te zien is en dat een testaanvraag dezelfde herkomst toont. Verwijder de testaanvraag via het beheer. Zet de uptimecontrole bij de domeinverhuis op `https://specified.be/api/health`.
- Voor het eigen toestel: open Account en kies **Dit toestel niet meetellen**. De instelling geldt per browser.
