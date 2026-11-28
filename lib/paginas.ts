import { CERTIFICATEN, CIJFERS, CONTACT, BEDRIJF, DIENSTENLIJST, JOBS, PROFIELEN, SECTOREN, STAPPEN_ENGINEER, WAARDEN } from "./inhoud";
import { LEEST_UIT_SUPABASE, supabaseLees } from "./beheer";
import * as EN from "./inhoud-en";
import { lokaalPad, type Taal } from "./taal";
import { formSleutel, formulieren } from "./formulieren";
import { uiStandaard } from "./ui-teksten";

/**
 * De bewerkbare teksten van de doorklikpagina's, op één plek.
 *
 * Elke pagina beschrijft haar velden met de huidige tekst als standaard. Het
 * beheer haalt deze beschrijving op (/api/pagina-schema) en bouwt er zelf het
 * formulier uit, zodat website en beheer nooit uit elkaar lopen. Opgeslagen
 * waarden staan in Supabase (pagina_inhoud, één rij per pagina); een leeg veld
 * betekent de standaardtekst.
 *
 * Elk veld heeft op de pagina een element met data-bewerk="<sleutel>", zodat
 * het voorbeeld in het beheer ernaartoe kan scrollen.
 */

export type SubVeld = { sleutel: string; label: string; max: number; soort?: "tekst" | "tekstvak" };
export type VeldDef =
  | { sleutel: string; label: string; soort: "tekst" | "tekstvak"; max: number; hint?: string; standaard: string }
  | { sleutel: string; label: string; soort: "lijst"; max: number; maxItems: number; hint?: string; standaard: string[] }
  | { sleutel: string; label: string; soort: "items"; velden: SubVeld[]; maxItems: number; hint?: string; standaard: Record<string, string>[] };
export type GroepDef = { titel: string; uitleg?: string; velden: VeldDef[] };
export type PaginaDef = {
  sleutel: string;
  titel: string;
  /** Waar de pagina op de website staat (null: gedeelde gegevens zonder eigen pagina). */
  pad: string | null;
  /** Welke pagina het voorbeeld toont (voor gedeelde gegevens een pagina die ze gebruikt). */
  voorbeeld: string;
  uitleg?: string;
  groepen: GroepDef[];
};

const tekst = (sleutel: string, label: string, standaard: string, max = 80, hint?: string): VeldDef => ({ sleutel, label, soort: "tekst", max, standaard, hint });
const tekstvak = (sleutel: string, label: string, standaard: string, max = 400, hint?: string): VeldDef => ({ sleutel, label, soort: "tekstvak", max, standaard, hint });
const lijst = (sleutel: string, label: string, standaard: string[], max = 60, maxItems = 16, hint?: string): VeldDef => ({ sleutel, label, soort: "lijst", max, maxItems, standaard, hint });
const TITEL_TEKST: SubVeld[] = [
  { sleutel: "titel", label: "Titel", max: 60 },
  { sleutel: "tekst", label: "Tekst", max: 300, soort: "tekstvak" },
];
const items = (sleutel: string, label: string, standaard: Record<string, string>[], velden: SubVeld[] = TITEL_TEKST, maxItems = 12, hint?: string): VeldDef => ({
  sleutel,
  label,
  soort: "items",
  velden,
  maxItems,
  standaard,
  hint,
});

const opsomming = (l: string[]) => l.slice(0, -1).join(", ").toLowerCase() + " en " + l[l.length - 1].toLowerCase();
const VRAAG: SubVeld[] = [
  { sleutel: "vraag", label: "Vraag", max: 140 },
  { sleutel: "antwoord", label: "Antwoord", max: 600, soort: "tekstvak" },
  { sleutel: "linkTekst", label: "Linktekst (optioneel)", max: 60 },
  { sleutel: "linkAdres", label: "Link naar (bv. /contact)", max: 120 },
];

// Vaste teksten (menu, labels): sleutel "ui." + pad in lib/teksten.ts, standaard per taal daaruit.
const vast = (pad: string, label: string, max = 40, hint?: string): VeldDef => tekst(`ui.${pad}`, label, uiStandaard("nl", `ui.${pad}`), max, hint);
const vastVak = (pad: string, label: string, max = 300, hint?: string): VeldDef => tekstvak(`ui.${pad}`, label, uiStandaard("nl", `ui.${pad}`), max, hint);

// Formulierteksten (lib/formulieren.ts): per sleutel de standaard van de taal.
const FORM_STANDAARD: Record<Taal, Record<string, string>> = { nl: {}, en: {} };
for (const taal of ["nl", "en"] as const) {
  const f = formulieren(taal);
  for (const soort of ["sollicitatie", "open-sollicitatie", "contact", "aanvraag"] as const) {
    FORM_STANDAARD[taal][formSleutel.knop(soort)] = f[soort].knop;
    FORM_STANDAARD[taal][formSleutel.bedankt(soort)] = f[soort].bedankt;
    for (const v of f[soort].velden) {
      FORM_STANDAARD[taal][formSleutel.veld(soort, v.naam)] = v.label;
      if (v.hint) FORM_STANDAARD[taal][formSleutel.hint(v.naam)] = v.hint;
      v.opties?.forEach((o, i) => (FORM_STANDAARD[taal][formSleutel.keuze(v.naam, i)] = o));
    }
  }
}
const vorm = (sleutel: string, label: string, max = 80): VeldDef => tekst(sleutel, label, FORM_STANDAARD.nl[sleutel], max);
const vormVak = (sleutel: string, label: string, max = 300): VeldDef => tekstvak(sleutel, label, FORM_STANDAARD.nl[sleutel], max);
const GEEN_VOORBEELD = "Niet zichtbaar in het voorbeeld.";
const aantalKeuzes = (naam: string) => Object.keys(FORM_STANDAARD.nl).filter((k) => k.startsWith(`ui.formulier.keuze.${naam}.`)).length;
const keuzes = (naam: string, label: string): VeldDef[] => Array.from({ length: aantalKeuzes(naam) }, (_, i) => vorm(formSleutel.keuze(naam, i), `${label}: keuze ${i + 1}`, 60));

export const PAGINAS: PaginaDef[] = [
  {
    sleutel: "algemeen",
    titel: "Gedeelde lijsten",
    pad: null,
    voorbeeld: "voor-bedrijven",
    uitleg: "Profielen, sectoren, attesten en cijfers staan op meerdere pagina's (Voor bedrijven, Voor engineers, FAQ). Hier pas je ze één keer aan.",
    groepen: [
      {
        titel: "Lijsten",
        velden: [
          lijst("profielen", "Profielen", PROFIELEN),
          lijst("sectoren", "Sectoren", SECTOREN),
          lijst("certificaten", "Attesten", CERTIFICATEN, 30),
          tekst("attestenZin", "Zin voor de attesten", "Onze consultants werken met deze attesten:", 100, "De attesten volgen achter deze zin, gescheiden door komma's."),
        ],
      },
      {
        titel: "In cijfers",
        velden: [
          items(
            "cijfers",
            "Cijfers",
            CIJFERS,
            [
              { sleutel: "waarde", label: "Getal", max: 10 },
              { sleutel: "label", label: "Omschrijving", max: 40 },
            ],
            6,
            "Alleen cijfers die Specified zelf opgaf.",
          ),
        ],
      },
    ],
  },
  {
    sleutel: "voor-bedrijven",
    titel: "Voor bedrijven",
    pad: "/voor-bedrijven",
    voorbeeld: "voor-bedrijven",
    groepen: [
      {
        titel: "Kop",
        velden: [
          tekst("titel", "Titel", "Jouw engineering partner", 50, "Het laatste woord komt in de accentletter."),
          tekstvak(
            "inleiding",
            "Inleiding",
            "Tijdelijke versterking nodig voor een project, onderhoud of een studie? Specified zet een eigen consultant in: de juiste persoon op de juiste plek, op het juiste moment. Lokaal talent voor lokale partners, met een transparante aanpak waarin communicatie centraal staat.",
            500,
          ),
          tekst("knopAanvraag", "Knop naar het aanvraagformulier", "Vraag een consultant aan", 40),
          tekst("knopContact", "Knop naar contact", "Neem contact op", 40),
        ],
      },
      { titel: "Wat we doen", velden: [tekst("dienstenKop", "Kop", "Wat we doen", 40), items("diensten", "Diensten", DIENSTENLIJST)] },
      {
        titel: "Profielen",
        uitleg: "De profielen zelf staan bij Gedeelde lijsten.",
        velden: [tekst("profielenKop", "Kop", "Profielen", 40), tekstvak("profielenTekst", "Tekst", "Onze consultants zijn engineers met een eigen specialisatie. Deze profielen zetten we in.", 300)],
      },
      {
        titel: "Sectoren",
        uitleg: "De sectoren zelf staan bij Gedeelde lijsten.",
        velden: [tekst("sectorenKop", "Kop", "Sectoren", 40), tekstvak("sectorenTekst", "Tekst", "We werken voor bedrijven in Vlaanderen, in deze sectoren.", 300)],
      },
      {
        titel: "Zo werkt het",
        velden: [
          tekst("stappenKop", "Kop", "Zo werkt het", 40),
          items("stappen", "Stappen", [
            { titel: "Je vraag", tekst: "Je vertelt welk project, welke installatie of welke studie versterking nodig heeft." },
            { titel: "Ons voorstel", tekst: "We stellen een consultant voor met de juiste specialisatie en ervaring." },
            { titel: "De start", tekst: "De consultant begint bij jou. Wij blijven bereikbaar en volgen de samenwerking op." },
          ]),
        ],
      },
      { titel: "In cijfers", uitleg: "De cijfers en attesten staan bij Gedeelde lijsten.", velden: [tekst("cijfersKop", "Kop", "In cijfers", 40)] },
      {
        titel: "Aanvraag",
        velden: [tekst("aanvraagKop", "Kop", "Vraag een consultant aan", 50), tekstvak("aanvraagTekst", "Tekst boven het formulier", "Vertel kort wat je zoekt. We nemen contact op om je vraag te bespreken.", 300)],
      },
    ],
  },
  {
    sleutel: "voor-engineers",
    titel: "Voor engineers",
    pad: "/voor-engineers",
    voorbeeld: "voor-engineers",
    groepen: [
      {
        titel: "Kop",
        velden: [
          tekst("titel", "Titel", "Jouw career partner", 50, "Het laatste woord komt in de accentletter."),
          tekstvak(
            "inleiding",
            "Inleiding",
            "Als consultant bij Specified ontdek je verschillende projecten en sectoren zonder je hele carrière op één pad vast te leggen. We begeleiden je keuzes, blijven in gesprek over wat je wil en laten je groeien tot expert of veelzijdige generalist.",
            500,
          ),
          tekst("knopVacatures", "Knop naar de vacatures", "Bekijk de vacatures", 40),
          tekst("knopOpen", "Knop naar open sollicitatie", "Stuur een open sollicitatie", 40),
        ],
      },
      { titel: "Waar we voor staan", velden: [tekst("waardenKop", "Kop", "Waar we voor staan", 40), items("waarden", "Waarden", WAARDEN)] },
      {
        titel: "Wie we zoeken",
        uitleg: "De profielen zelf staan bij Gedeelde lijsten.",
        velden: [tekst("zoekenKop", "Kop", "Wie we zoeken", 40), tekstvak("zoekenTekst", "Tekst", "Ervaren engineers, maar ook studenten en starters die hun eerste stappen willen zetten.", 300)],
      },
      {
        titel: "Waar je werkt",
        uitleg: "Sectoren en attesten staan bij Gedeelde lijsten.",
        velden: [tekst("werkKop", "Kop", "Waar je werkt", 40), tekstvak("werkTekst", "Tekst", "Bij onze partners in Vlaanderen, in deze sectoren.", 300)],
      },
      {
        titel: "Zo verloopt het",
        velden: [
          tekst("stappenKop", "Kop", "Zo verloopt het", 40),
          items("stappen", "Stappen", STAPPEN_ENGINEER),
          tekstvak("stappenNa", "Tekst onder de stappen", "Geen twee engineers zijn gelijk, dus we passen het traject aan waar dat nodig is.", 300),
        ],
      },
      {
        titel: "Afsluiter",
        velden: [
          tekst("slotKop", "Kop", "Staat jouw job er niet tussen?", 60),
          tekstvak("slotTekst", "Tekst", "We zoeken ook buiten de openstaande vacatures. Stuur ons je cv en vertel wat je zoekt.", 300),
          tekst("slotKnop", "Knop", "Stuur een open sollicitatie", 40),
        ],
      },
    ],
  },
  {
    sleutel: "vacatures",
    titel: "Vacatures",
    pad: "/vacatures",
    voorbeeld: "vacatures",
    uitleg: "De vacatures zelf beheer je bij Vacatures. Het aantal open vacatures in de inleiding telt de website zelf.",
    groepen: [
      {
        titel: "Kop",
        velden: [
          tekst("titel", "Titel", JOBS.titel, 40),
          tekst("inleidingLeeg", "Inleiding als er geen open vacatures zijn", "Er staan op dit moment geen open vacatures online.", 160),
        ],
      },
      {
        titel: "Afsluiter onder de lijst",
        velden: [
          tekst("slotKop", "Kop", "Staat jouw job er niet tussen?", 60),
          tekstvak("slotTekst", "Tekst", "We zoeken ook buiten de openstaande vacatures.", 300),
          tekst("slotKnop", "Knop", "Stuur een open sollicitatie", 40),
        ],
      },
      {
        titel: "Lijst en filter",
        velden: [
          vast("jobs.vakgebied", "Naam van de filter", 30),
          vast("jobs.alleFilter", "Knop om alles te tonen", 20),
          vast("jobs.ingevuld", "Label bij een ingevulde vacature", 20),
          vast("jobs.nieuw", "Woord bij een vacature van vandaag", 12),
          vast("jobs.vandaag", "Regel eronder bij een vacature van vandaag", 20),
          vast("jobs.dag", "Na het getal bij één dag", 20),
          vast("jobs.dagen", "Na het getal bij meer dagen", 20),
          vast("jobs.geenInVakgebied", "Tekst als de filter niets vindt", 100, GEEN_VOORBEELD),
        ],
      },
      {
        titel: "Op de pagina van een vacature",
        uitleg: "Deze teksten zie je op de pagina van een vacature, niet in het voorbeeld hiernaast.",
        velden: [
          vast("vacature.alle", "Link terug naar alle vacatures"),
          vast("vacature.vakgebied", "Label vakgebied", 30),
          vast("vacature.locatie", "Label locatie", 30),
          vast("vacature.uren", "Label uren", 30),
          vast("vacature.ervaring", "Label ervaring", 30),
          vast("vacature.opleiding", "Label opleiding", 30),
          vast("vacature.talen", "Label talen", 30),
          vast("vacature.geplaatst", "Label publicatiedatum", 30),
          vast("vacature.profiel", "Kop boven de vereisten"),
          vast("vacature.niceToHave", "Kop boven mooi meegenomen"),
          vast("vacature.aanbod", "Kop boven het aanbod"),
          vast("vacature.solliciteer", "Knop en kop solliciteren"),
          vast("vacature.isIngevuld", "Melding bij een ingevulde vacature", 60),
          vast("vacature.bekijkOpen", "Knop bij een ingevulde vacature"),
          vast("vacature.teLaat", "Kop bij een ingevulde vacature", 30),
          vastVak("vacature.teLaatTekst", "Tekst bij een ingevulde vacature", 200),
          vast("vacature.open", "Knop open sollicitatie bij een ingevulde vacature"),
        ],
      },
    ],
  },
  {
    sleutel: "contact",
    titel: "Contact",
    pad: "/contact",
    voorbeeld: "contact",
    uitleg: "E-mail, telefoon en LinkedIn pas je aan bij Homepage, onder Contact en footer: die staan op elke pagina.",
    groepen: [
      {
        titel: "Kop",
        velden: [
          tekst("titel", "Titel", "Laten we kennismaken", 50),
          tekstvak("inleiding", "Inleiding", "Een vraag over een project, een samenwerking of een job? Stuur een bericht, mail of bel ons.", 300),
        ],
      },
      {
        titel: "Adres",
        velden: [
          tekst("bedrijfsnaam", "Bedrijfsnaam", BEDRIJF.naam, 60),
          tekst("straat", "Straat en nummer", CONTACT.straat, 60),
          tekst("postcode", "Postcode en gemeente", CONTACT.postcode, 60),
          tekst("ondernemingsnummer", "Ondernemingsnummer", BEDRIJF.ondernemingsnummer, 30),
        ],
      },
      {
        titel: "Labels",
        velden: [
          vast("contact.email", "Label boven het e-mailadres", 30),
          vast("contact.telefoon", "Label boven het telefoonnummer", 30),
          vast("contact.adres", "Label boven het adres", 30),
          vast("contact.volg", "Label boven LinkedIn", 30),
          vast("contact.ondernemingsnummer", "Label voor het ondernemingsnummer", 40),
        ],
      },
    ],
  },
  {
    sleutel: "faq",
    titel: "Veelgestelde vragen",
    pad: "/faq",
    voorbeeld: "faq",
    uitleg: "Ook Google toont deze vragen in de zoekresultaten. Een link moet met / (een pagina van de site) of https:// beginnen.",
    groepen: [
      { titel: "Kop", velden: [tekst("titel", "Titel", "Veelgestelde vragen", 50), tekstvak("inleiding", "Inleiding", "Staat je vraag er niet bij? Neem gerust contact op.", 300)] },
      {
        titel: "Eerste groep",
        velden: [
          tekst("groep1Kop", "Kop", "Over Specified", 40),
          items(
            "groep1",
            "Vragen",
            [
              {
                vraag: "Wat doet Specified?",
                antwoord:
                  "Specified is een engineering consultancy uit Kontich. Onze consultants versterken tijdelijk de projecten, het onderhoud en de studies van bedrijven. We koppelen lokaal talent aan lokale partners.",
              },
              { vraag: "In welke sectoren werken jullie?", antwoord: `Onze klanten zijn actief in ${opsomming(SECTOREN)}.` },
              { vraag: "In welke regio zijn jullie actief?", antwoord: "In Vlaanderen. Ons kantoor ligt in Kontich, bij Antwerpen." },
            ],
            VRAAG,
            12,
          ),
        ],
      },
      {
        titel: "Tweede groep",
        velden: [
          tekst("groep2Kop", "Kop", "Voor engineers", 40),
          items(
            "groep2",
            "Vragen",
            [
              { vraag: "Welke profielen zoeken jullie?", antwoord: `We werken met deze profielen: ${opsomming(PROFIELEN)}. Zowel ervaren engineers als studenten en starters zijn welkom.` },
              {
                vraag: "Hoe verloopt een sollicitatie?",
                antwoord:
                  "We bekijken eerst je cv. Daarna volgt een eerste gesprek via Teams en een tweede gesprek bij ons in Kontich, met Tom en Simon. Waar nodig passen we het traject aan.",
              },
              {
                vraag: "Mijn job staat er niet tussen. Kan ik toch solliciteren?",
                antwoord: "Ja. We zoeken ook buiten de openstaande vacatures.",
                linkTekst: "Stuur een open sollicitatie",
                linkAdres: "/open-sollicitatie",
              },
              { vraag: "Waarom staat er geen salaris bij de vacatures?", antwoord: "Een loonpakket hangt af van je ervaring en van het project. We bespreken het in een persoonlijk gesprek." },
              {
                vraag: "Wat gebeurt er met mijn gegevens?",
                antwoord: "We gebruiken je gegevens alleen om je sollicitatie te behandelen.",
                linkTekst: "Lees de privacyverklaring",
                linkAdres: "/privacy",
              },
            ],
            VRAAG,
            12,
          ),
        ],
      },
      {
        titel: "Derde groep",
        velden: [
          tekst("groep3Kop", "Kop", "Voor bedrijven", 40),
          items(
            "groep3",
            "Vragen",
            [
              {
                vraag: "Hoe vraag ik een consultant aan?",
                antwoord: "Via het aanvraagformulier. Vertel kort wat je zoekt, dan nemen we contact op om je vraag te bespreken.",
                linkTekst: "Vraag een consultant aan",
                linkAdres: "/voor-bedrijven#aanvraag",
              },
              { vraag: "Waarvoor kan ik een consultant inzetten?", antwoord: "Voor tijdelijke versterking van een project, voor onderhoud, voor studies en voor het optimaliseren van bestaande processen." },
            ],
            VRAAG,
            12,
          ),
        ],
      },
      { titel: "Afsluiter", velden: [tekst("slotKnop", "Knop naar contact", "Neem contact op", 40)] },
    ],
  },
  {
    sleutel: "open-sollicitatie",
    titel: "Open sollicitatie",
    pad: "/open-sollicitatie",
    voorbeeld: "open-sollicitatie",
    groepen: [
      {
        titel: "Kop",
        velden: [
          tekst("titel", "Titel", "Open sollicitatie", 50),
          tekstvak(
            "inleiding",
            "Inleiding",
            "Staat jouw job er niet tussen? We zoeken ook buiten de openstaande vacatures. Stuur ons je cv en vertel wat je zoekt, dan bekijken we samen wat past.",
            400,
          ),
        ],
      },
    ],
  },
  {
    sleutel: "blog",
    titel: "Blog (overzicht)",
    pad: "/blog",
    voorbeeld: "blog",
    uitleg: "De kop van het blogoverzicht. De artikels zelf beheer je bij Blog.",
    groepen: [
      { titel: "Kop", velden: [tekst("titel", "Titel", "Blog", 40), tekstvak("inleiding", "Inleiding", "Inzichten, tips en verhalen over engineering, consultancy en carrière.", 300)] },
      {
        titel: "Labels bij de artikels",
        velden: [
          vast("blog.lees", "Link onder een artikel", 30),
          vast("blog.leeg", "Tekst als er nog geen artikels zijn", 100, GEEN_VOORBEELD),
          vast("blog.terug", "Link terug (op de pagina van een artikel)"),
          vast("blog.door", "Woord voor de naam van de auteur", 15),
        ],
      },
    ],
  },
  {
    sleutel: "menu",
    titel: "Menu en footer",
    pad: null,
    voorbeeld: "faq",
    uitleg: "Deze teksten staan op elke pagina. Eén naam geldt voor het menu bovenaan, het mobiele menu en de footer. E-mail, telefoon, LinkedIn en de regel onderaan pas je aan bij Homepage.",
    groepen: [
      {
        titel: "Menu",
        velden: [
          vast("menu.bedrijven", "Voor bedrijven", 30),
          vast("menu.engineers", "Voor engineers", 30),
          vast("menu.vacatures", "Vacatures", 20),
          vast("menu.blog", "Blog", 20),
          vast("menu.overOns", "Over ons", 20),
          vast("menu.faq", "Veelgestelde vragen (footer)", 30),
          vast("menu.contact", "Contact (footer)", 20),
          vast("menu.contactKnop", "Knop rechtsboven", 30),
          vast("thema.licht", "Knop naar het lichte thema (mobiel menu)", 30),
          vast("thema.donker", "Knop naar het donkere thema (mobiel menu)", 30),
        ],
      },
      {
        titel: "Footer onderaan",
        velden: [
          vast("juridisch.privacy", "Privacy", 30),
          vast("juridisch.cookies", "Cookies", 30),
          vast("juridisch.voorwaarden", "Algemene voorwaarden", 30),
          vast("juridisch.disclaimer", "Disclaimer", 30),
          vast("juridisch.toegankelijkheid", "Toegankelijkheid", 30),
          vast("juridisch.cookievoorkeuren", "Cookievoorkeuren", 30),
        ],
      },
      {
        titel: "Cookiebanner",
        uitleg: "De banner is niet zichtbaar in het voorbeeld. Weigeren moet even duidelijk blijven als aanvaarden.",
        velden: [
          vastVak("cookie.tekstVoor", "Tekst voor de link", 300),
          vast("cookie.link", "Linktekst naar het cookiebeleid", 30),
          vast("cookie.alles", "Knop alles aanvaarden", 30),
          vast("cookie.noodzakelijk", "Knop alleen noodzakelijke", 30),
        ],
      },
      {
        titel: "Overige",
        velden: [
          vast("sneeuw", "Knop om de sneeuw te verbergen (kerstthema)", 20, GEEN_VOORBEELD),
          vast("nietGevonden.kop1", "Pagina niet gevonden: eerste regel", 30, GEEN_VOORBEELD),
          vast("nietGevonden.kop2", "Pagina niet gevonden: tweede regel", 30, GEEN_VOORBEELD),
          vastVak("nietGevonden.tekst", "Pagina niet gevonden: tekst", 200, GEEN_VOORBEELD),
          vast("nietGevonden.home", "Pagina niet gevonden: knop naar de homepage", 30, GEEN_VOORBEELD),
          vast("nietGevonden.vacatures", "Pagina niet gevonden: knop naar vacatures", 30, GEEN_VOORBEELD),
        ],
      },
    ],
  },
  {
    sleutel: "formulieren",
    titel: "Formulieren",
    pad: null,
    voorbeeld: "formulieren",
    uitleg: "De labels, knoppen en bedanktekst van de formulieren. Een andere naam voor een keuze verandert alleen wat de bezoeker ziet; de mail aan Specified houdt de oorspronkelijke naam.",
    groepen: [
      {
        titel: "Velden",
        velden: [
          vorm("ui.formulier.veld.naam", "Naam", 40),
          vorm("ui.formulier.veld.bedrijf", "Bedrijf", 40),
          vorm("ui.formulier.veld.email", "E-mail", 40),
          vorm("ui.formulier.veld.telefoon", "Telefoon", 40),
          vorm("ui.formulier.veld.woonplaats", "Woonplaats", 40),
          vorm("ui.formulier.veld.linkedin", "LinkedIn-profiel", 40),
          vorm("ui.formulier.hint.linkedin", "Hulptekst bij LinkedIn", 100),
          vorm("ui.formulier.veld.beschikbaar", "Beschikbaar vanaf", 40),
          vorm("ui.formulier.veld.cv", "Cv", 30),
          vorm("ui.formulier.hint.cv", "Hulptekst bij het cv", 100),
          vorm("ui.formulier.bericht.sollicitatie", "Vraag bij het berichtveld (sollicitatie)", 80),
          vorm("ui.formulier.bericht.open-sollicitatie", "Vraag bij het berichtveld (open sollicitatie)", 80),
          vorm("ui.formulier.bericht.contact", "Vraag bij het berichtveld (contact)", 80),
          vorm("ui.formulier.bericht.aanvraag", "Vraag bij het berichtveld (aanvraag consultant)", 80),
          vorm("ui.formulier.veld.start", "Gewenste start", 40),
        ],
      },
      { titel: "Hoe ben je bij ons terechtgekomen", velden: [vorm("ui.formulier.veld.herkomst", "Vraag", 80), ...keuzes("herkomst", "Herkomst")] },
      { titel: "Welk profiel zoek je", velden: [vorm("ui.formulier.veld.profiel", "Vraag", 80), ...keuzes("profiel", "Profiel")] },
      {
        titel: "Knoppen en bedankteksten",
        uitleg: "De bedanktekst verschijnt na het versturen en is niet zichtbaar in het voorbeeld. De bevestigingsmail houdt de standaardtekst.",
        velden: [
          vorm("ui.formulier.knop.sollicitatie", "Knop sollicitatie", 40),
          vorm("ui.formulier.knop.open-sollicitatie", "Knop open sollicitatie", 40),
          vorm("ui.formulier.knop.contact", "Knop contact", 40),
          vorm("ui.formulier.knop.aanvraag", "Knop aanvraag consultant", 40),
          vormVak("ui.formulier.bedankt.sollicitatie", "Bedanktekst sollicitatie", 300),
          vormVak("ui.formulier.bedankt.open-sollicitatie", "Bedanktekst open sollicitatie", 300),
          vormVak("ui.formulier.bedankt.contact", "Bedanktekst contact", 300),
          vormVak("ui.formulier.bedankt.aanvraag", "Bedanktekst aanvraag consultant", 300),
        ],
      },
      {
        titel: "Rond het formulier",
        velden: [
          vast("formulier.kies", "Lege keuze in een lijst", 20),
          vast("formulier.optioneel", "Toevoeging bij een niet-verplicht veld", 20),
          vastVak("formulier.akkoordVoor", "Akkoordzin (voor de link)", 200),
          vast("formulier.akkoordLink", "Linktekst naar de privacyverklaring"),
          vast("formulier.bezig", "Tekst op de knop tijdens het versturen", 40, GEEN_VOORBEELD),
          vast("formulier.verstuurd", "Kop na het versturen", 30, GEEN_VOORBEELD),
          vastVak("formulier.bevestiging", "Zin over de bevestigingsmail", 200, GEEN_VOORBEELD),
          vast("formulier.cvType", "Foutmelding verkeerd bestand", 100, GEEN_VOORBEELD),
          vast("formulier.cvGroot", "Foutmelding te groot bestand", 100, GEEN_VOORBEELD),
          vast("formulier.lukt", "Foutmelding versturen mislukt", 100, GEEN_VOORBEELD),
          vast("formulier.verbinding", "Foutmelding geen verbinding", 120, GEEN_VOORBEELD),
        ],
      },
    ],
  },
];

/**
 * De Engelse standaardteksten, per pagina en veld. Zelfde velden en labels als
 * hierboven (het beheer blijft Nederlands); alleen de standaard verschilt.
 * Ontbreekt een veld hier, dan geldt de Nederlandse standaard.
 */
const opsommingEn = (l: string[]) => l.slice(0, -1).join(", ").toLowerCase() + " and " + l[l.length - 1].toLowerCase();

const STANDAARD_EN: Record<string, Record<string, unknown>> = {
  algemeen: {
    profielen: EN.PROFIELEN,
    sectoren: EN.SECTOREN,
    certificaten: EN.CERTIFICATEN,
    attestenZin: "Our consultants hold these certificates:",
    cijfers: EN.CIJFERS,
  },
  "voor-bedrijven": {
    titel: "Your engineering partner",
    inleiding:
      "Need temporary reinforcement for a project, maintenance or a study? Specified deploys one of its own consultants: the right person in the right place, at the right time. Local talent for local partners, with a transparent approach built on communication.",
    knopAanvraag: "Request a consultant",
    knopContact: "Get in touch",
    dienstenKop: "What we do",
    diensten: EN.DIENSTENLIJST,
    profielenKop: "Profiles",
    profielenTekst: "Our consultants are engineers with their own specialization. These are the profiles we deploy.",
    sectorenKop: "Sectors",
    sectorenTekst: "We work for companies in Flanders, in these sectors.",
    stappenKop: "How it works",
    stappen: [
      { titel: "Your request", tekst: "You tell us which project, installation or study needs reinforcement." },
      { titel: "Our proposal", tekst: "We propose a consultant with the right specialization and experience." },
      { titel: "The start", tekst: "The consultant starts at your company. We stay available and follow up on the collaboration." },
    ],
    cijfersKop: "In numbers",
    aanvraagKop: "Request a consultant",
    aanvraagTekst: "Briefly tell us what you are looking for. We will contact you to discuss your request.",
  },
  "voor-engineers": {
    titel: "Your career partner",
    inleiding:
      "As a consultant at Specified, you discover different projects and sectors without committing your whole career to one path. We guide your choices, keep talking about what you want and help you grow into an expert or a versatile generalist.",
    knopVacatures: "View the jobs",
    knopOpen: "Send a general application",
    waardenKop: "What we stand for",
    waarden: EN.WAARDEN,
    zoekenKop: "Who we are looking for",
    zoekenTekst: "Experienced engineers, but also students and graduates who want to take their first steps.",
    werkKop: "Where you work",
    werkTekst: "With our partners in Flanders, in these sectors.",
    stappenKop: "How it goes",
    stappen: EN.STAPPEN_ENGINEER,
    stappenNa: "No two engineers are the same, so we adapt the process where needed.",
    slotKop: "Your job not listed?",
    slotTekst: "We also recruit beyond the open positions. Send us your resume and tell us what you are looking for.",
    slotKnop: "Send a general application",
  },
  vacatures: {
    titel: EN.JOBS.titel,
    inleidingLeeg: "There are no open positions online at the moment.",
    slotKop: "Your job not listed?",
    slotTekst: "We also recruit beyond the open positions.",
    slotKnop: "Send a general application",
  },
  contact: {
    titel: "Let's get acquainted",
    inleiding: "A question about a project, a collaboration or a job? Send a message, email or call us.",
    bedrijfsnaam: EN.BEDRIJF.naam,
    straat: EN.CONTACT.straat,
    postcode: EN.CONTACT.postcode,
    ondernemingsnummer: EN.BEDRIJF.ondernemingsnummer,
  },
  faq: {
    titel: "Frequently asked questions",
    inleiding: "Can't find your question? Feel free to get in touch.",
    groep1Kop: "About Specified",
    groep1: [
      {
        vraag: "What does Specified do?",
        antwoord:
          "Specified is an engineering consultancy based in Kontich. Our consultants temporarily strengthen companies' projects, maintenance and studies. We connect local talent with local partners.",
      },
      { vraag: "Which sectors do you work in?", antwoord: `Our clients are active in ${opsommingEn(EN.SECTOREN)}.` },
      { vraag: "Which region do you cover?", antwoord: "Flanders. Our office is in Kontich, near Antwerp." },
    ],
    groep2Kop: "For engineers",
    groep2: [
      { vraag: "Which profiles are you looking for?", antwoord: `We work with these profiles: ${opsommingEn(EN.PROFIELEN)}. Experienced engineers as well as students and graduates are welcome.` },
      {
        vraag: "How does the application process work?",
        antwoord:
          "We first review your resume. This is followed by a first interview via Teams and a second interview at our office in Kontich, with Tom and Simon. We adapt the process where needed.",
      },
      {
        vraag: "My job is not listed. Can I still apply?",
        antwoord: "Yes. We also recruit beyond the open positions.",
        linkTekst: "Send a general application",
        linkAdres: "/open-sollicitatie",
      },
      { vraag: "Why don't the job openings mention a salary?", antwoord: "A salary package depends on your experience and on the project. We discuss it in a personal conversation." },
      {
        vraag: "What happens to my data?",
        antwoord: "We only use your data to process your application.",
        linkTekst: "Read the privacy policy",
        linkAdres: "/privacy",
      },
    ],
    groep3Kop: "For companies",
    groep3: [
      {
        vraag: "How do I request a consultant?",
        antwoord: "Through the request form. Briefly tell us what you are looking for and we will contact you to discuss your request.",
        linkTekst: "Request a consultant",
        linkAdres: "/voor-bedrijven#aanvraag",
      },
      { vraag: "What can I deploy a consultant for?", antwoord: "For temporary reinforcement of a project, for maintenance, for studies and for optimizing existing processes." },
    ],
    slotKnop: "Get in touch",
  },
  "open-sollicitatie": {
    titel: "General application",
    inleiding:
      "Your job not listed? We also recruit beyond the open positions. Send us your resume and tell us what you are looking for, and we will look together at what fits.",
  },
  menu: {},
  formulieren: {},
  blog: {
    titel: "Blog",
    inleiding: "Insights, tips and stories about engineering, consultancy and careers.",
  },
};

const PAGINAS_EN: PaginaDef[] = PAGINAS.map((p) => ({
  ...p,
  pad: p.pad ? lokaalPadEn(p.pad) : null,
  groepen: p.groepen.map((g) => ({
    ...g,
    velden: g.velden.map((v) => {
      const en = v.sleutel.startsWith("ui.") ? (FORM_STANDAARD.en[v.sleutel] ?? uiStandaard("en", v.sleutel)) : STANDAARD_EN[p.sleutel]?.[v.sleutel];
      return en === undefined ? v : ({ ...v, standaard: en } as VeldDef);
    }),
  })),
}));

function lokaalPadEn(pad: string) {
  return lokaalPad("en", pad);
}

/** De beschrijving van de pagina's met de standaardteksten van een taal. */
export const paginasVoor = (taal: Taal): PaginaDef[] => (taal === "en" ? PAGINAS_EN : PAGINAS);

export const paginaDef = (sleutel: string, taal: Taal = "nl") => paginasVoor(taal).find((p) => p.sleutel === sleutel);


/**
 * De samengevoegde teksten van een pagina. Welke sleutel een tekst, een lijst of
 * rijen bevat, staat in de beschrijving hierboven; de weergaven lezen ze zo.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- de vorm per sleutel staat in PAGINAS
export type PaginaTeksten = Record<string, any>;

const gevuld = (v: unknown) => typeof v === "string" && v.trim() !== "";

/** Legt opgeslagen waarden over de standaard. Leeg of ongeldig valt terug op de standaardtekst. */
export function samenvoegenPagina(def: PaginaDef, opgeslagen: unknown): PaginaTeksten {
  const o = opgeslagen && typeof opgeslagen === "object" ? (opgeslagen as Record<string, unknown>) : {};
  const uit: PaginaTeksten = {};
  for (const v of def.groepen.flatMap((g) => g.velden)) {
    const w = o[v.sleutel];
    if (v.soort === "tekst" || v.soort === "tekstvak") {
      uit[v.sleutel] = gevuld(w) ? String(w).trim() : v.standaard;
    } else if (v.soort === "lijst") {
      const l = Array.isArray(w) ? w.filter(gevuld).map((x) => String(x).trim()) : [];
      uit[v.sleutel] = l.length ? l : v.standaard;
    } else if (v.soort === "items") {
      const eerste = v.velden[0].sleutel;
      const l = Array.isArray(w)
        ? w
            .filter((r) => r && typeof r === "object" && gevuld((r as Record<string, unknown>)[eerste]))
            .map((r) => Object.fromEntries(v.velden.map((s) => [s.sleutel, gevuld((r as Record<string, unknown>)[s.sleutel]) ? String((r as Record<string, unknown>)[s.sleutel]).trim() : ""])))
        : [];
      uit[v.sleutel] = l.length ? l : v.standaard;
    }
  }
  return uit;
}

/** Alleen links naar een pagina van de site of een https-adres. */
export const veiligeLinkAdres = (v?: string) => (v && /^(\/(?!\/)|https:\/\/)/.test(v) ? v : undefined);

/** De teksten van een pagina: uit het beheer (Supabase) met de standaard als terugval. */
export async function getPagina(sleutel: string, taal: Taal = "nl"): Promise<PaginaTeksten> {
  const def = paginaDef(sleutel, taal);
  if (!def) throw new Error(`Onbekende pagina ${sleutel}`);
  if (!LEEST_UIT_SUPABASE) return samenvoegenPagina(def, {});
  try {
    const rijSleutel = taal === "nl" ? sleutel : `${taal}:${sleutel}`;
    const [rij] = await supabaseLees<{ waarde: unknown }>(`pagina_inhoud?select=waarde&sleutel=eq.${encodeURIComponent(rijSleutel)}`);
    return samenvoegenPagina(def, rij?.waarde);
  } catch {
    return samenvoegenPagina(def, {});
  }
}

/** Gedeelde lijsten en de teksten van één pagina, samen. */
export async function getPaginaMetAlgemeen(sleutel: string, taal: Taal = "nl") {
  const [t, algemeen] = await Promise.all([getPagina(sleutel, taal), getPagina("algemeen", taal)]);
  return { t, algemeen };
}
