import { randomUUID } from "node:crypto";
import { NextResponse, after } from "next/server";
import { meldFout } from "@/lib/foutmelding";
import { CV_EXTENSIES, CV_MAX_BYTES, FORMULIEREN, SOORT_TITEL, formulieren, isSoort } from "@/lib/formulieren";
import { isTaal, type Taal } from "@/lib/taal";
import { stuurNaarBeheer } from "@/lib/leads-doorsturen";
import { bevestigingHtml, meldingHtml } from "@/lib/mail-sjabloon";
import { BEHEER_URL } from "@/lib/beheer";
import { ui } from "@/lib/teksten";

/** Meldingen aan de bezoeker, in de taal van het formulier. De melding aan Specified blijft Nederlands. */
const M = {
  nl: {
    ongeldig: "Ongeldige aanvraag.",
    teVaak: "Te veel aanvragen na elkaar. Probeer het over tien minuten opnieuw.",
    lezen: "Het formulier kon niet gelezen worden. Is het bestand kleiner dan 4 MB?",
    onbekend: "Onbekend formulier.",
    akkoord: "Vink aan dat je akkoord gaat met de privacyverklaring.",
    cv: "Voeg je cv toe.",
    cvType: "Het cv moet een pdf- of Word-bestand zijn.",
    cvGroot: "Het cv is groter dan 4 MB.",
    vulIn: (l: string) => `Vul "${l}" in.`,
    teLang: (l: string) => `"${l}" is te lang.`,
    email: "Dat e-mailadres klopt niet.",
    url: "Dat lijkt geen geldige link.",
    datum: (l: string) => `"${l}" is geen geldige datum.`,
    kies: (l: string) => `Kies een optie bij "${l}".`,
    nietIngesteld: "Versturen lukt nu niet. Mail ons op info@specified.be, dan helpen we je verder.",
    mislukt: "Versturen lukt nu niet. Probeer het later opnieuw of mail ons op info@specified.be.",
    onderwerp: (soort: string) => `We hebben je ${soort === "contact" ? "bericht" : soort === "aanvraag" ? "aanvraag" : "sollicitatie"} ontvangen`,
    dag: "Hallo,",
    kop: "Goed ontvangen.",
    automatisch: "Dit is een automatische bevestiging. Heb je nog een vraag, antwoord dan gewoon op deze mail.",
    adres: "Veldkant 31a, 2550 Kontich",
  },
  en: {
    ongeldig: "Invalid request.",
    teVaak: "Too many requests in a row. Please try again in ten minutes.",
    lezen: "The form could not be read. Is the file smaller than 4 MB?",
    onbekend: "Unknown form.",
    akkoord: "Please confirm that you agree to the privacy policy.",
    cv: "Please add your resume.",
    cvType: "Your resume must be a PDF or Word file.",
    cvGroot: "Your resume is larger than 4 MB.",
    vulIn: (l: string) => `Please fill in "${l}".`,
    teLang: (l: string) => `"${l}" is too long.`,
    email: "That email address is not valid.",
    url: "That link does not look valid.",
    datum: (l: string) => `"${l}" is not a valid date.`,
    kies: (l: string) => `Please choose an option for "${l}".`,
    nietIngesteld: "Sending is not possible right now. Email us at info@specified.be and we will help you.",
    mislukt: "Sending is not possible right now. Please try again later or email us at info@specified.be.",
    onderwerp: (soort: string) => `We have received your ${soort === "contact" ? "message" : soort === "aanvraag" ? "request" : "application"}`,
    dag: "Hello,",
    kop: "Well received.",
    automatisch: "This is an automatic confirmation. If you have any questions, simply reply to this email.",
    adres: "Veldkant 31a, 2550 Kontich, Belgium",
  },
} satisfies Record<Taal, unknown>;

/**
 * Ontvangt de formulieren van de site (sollicitatie, open sollicitatie,
 * contact, aanvraag consultant) en mailt ze via Resend:
 *  - een melding naar Specified (FORMULIER_AAN), met het cv als bijlage en
 *    het adres van de bezoeker als antwoordadres;
 *  - een bevestiging naar de bezoeker. Die bevat alleen vaste tekst: wie het
 *    formulier misbruikt met andermans adres, kan zo geen eigen boodschap
 *    vanaf het domein van Specified laten versturen.
 *
 * Daarnaast gaat een kopie naar het beheer, dat er een lead van maakt in de
 * pipeline (sinds 2026-12-06; daarvoor werd niets opgeslagen). Een formulier
 * geldt als verstuurd zodra het op minstens één plek binnen is: Resend aanvaardt
 * de melding (de lead volgt dan na het antwoord), of, als de mail niet vertrekt
 * of niet ingesteld is, het beheer bewaart de lead meteen (sinds 2026-12-07).
 * Wat mislukt, gaat als foutmelding naar SteylVisuals (lib/foutmelding).
 *
 * Nodig in Vercel: RESEND_API_KEY, FORMULIER_AAN en FORMULIER_VAN (een adres
 * op een in Resend geverifieerd domein), eventueel een aparte afzender via
 * FORMULIER_BEVESTIGING_VAN. Voor de leads: LEADS_GEHEIM (gelijk aan dat in
 * het beheer) en NEXT_PUBLIC_BEHEER_URL; zonder die twee wordt niets bewaard.
 */
export const runtime = "nodejs";

const MAX_PER_VENSTER = 5;
const VENSTER = 10 * 60 * 1000;
const pogingen = new Map<string, number[]>();

/** Per server(instantie); remt een bot die één formulier blijft insturen. */
function teVaak(ip: string): boolean {
  const nu = Date.now();
  const recent = (pogingen.get(ip) ?? []).filter((t) => nu - t < VENSTER);
  recent.push(nu);
  pogingen.set(ip, recent);
  if (pogingen.size > 2000) pogingen.clear();
  return recent.length > MAX_PER_VENSTER;
}

const EMAIL = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]{2,}$/;
const eenRegel = (v: string) => v.replace(/[\r\n\t]+/g, " ").trim();

/**
 * Kijkt naar de eerste bytes, niet alleen naar de extensie: een hernoemd
 * bestand komt anders als bijlage in de mailbox van Specified terecht.
 * pdf begint met %PDF-, docx is een zip (PK..), doc een OLE-bestand.
 */
const HANDTEKENING: Record<string, number[]> = {
  ".pdf": [0x25, 0x50, 0x44, 0x46, 0x2d],
  ".docx": [0x50, 0x4b, 0x03, 0x04],
  ".doc": [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1],
};
async function echtCv(bestand: File): Promise<boolean> {
  const naam = bestand.name.toLowerCase();
  const ext = Object.keys(HANDTEKENING).find((e) => naam.endsWith(e));
  if (!ext) return false;
  const verwacht = HANDTEKENING[ext];
  const begin = new Uint8Array(await bestand.slice(0, verwacht.length).arrayBuffer());
  return verwacht.every((b, i) => begin[i] === b);
}

function fout(boodschap: string, status = 400, veld?: string) {
  return NextResponse.json({ ok: false, fout: boodschap, veld }, { status });
}

async function stuur(sleutel: string, mail: Record<string, unknown>): Promise<boolean> {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${sleutel}`, "Content-Type": "application/json" },
    body: JSON.stringify(mail),
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`Resend weigerde de mail (${res.status}): ${(await res.text()).slice(0, 300)}`);
  return true;
}

export async function POST(req: Request) {
  // De taal staat ook in het formulier, maar dat lezen we pas na de eerste controles.
  let m = M.nl;
  // Alleen formulieren van de eigen site. Browsers sturen bij een POST altijd
  // een Origin mee; zonder is het een script, en dat weigeren we.
  let host = "";
  try {
    host = new URL(req.headers.get("origin") ?? "").host;
  } catch {
    /* ontbreekt, "null" of onzin: geen eigen pagina */
  }
  if (!host || host !== req.headers.get("host")) return fout(m.ongeldig, 403);

  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "onbekend";
  if (teVaak(ip)) return fout(m.teVaak, 429);

  let data: FormData;
  try {
    data = await req.formData();
  } catch {
    return fout(m.lezen, 413);
  }

  const ruweTaal = data.get("taal");
  const taal: Taal = isTaal(ruweTaal) ? ruweTaal : "nl";
  m = M[taal];

  const soort = data.get("soort");
  if (!isSoort(soort)) return fout(m.onbekend);

  // Valkuil voor bots: een veld dat mensen niet zien. Ingevuld of te snel
  // verstuurd betekent doen alsof het gelukt is, zonder te mailen.
  const gestart = Number(data.get("gestart"));
  if (data.get("website") || !gestart || Date.now() - gestart < 2500) return NextResponse.json({ ok: true });

  if (data.get("akkoord") !== "ja") return fout(m.akkoord, 400, "akkoord");

  // Controleren met de velden in de taal van de bezoeker; bewaren met de
  // Nederlandse labels en keuzes, voor de melding aan Specified.
  const { velden } = formulieren(taal)[soort];
  const nlVelden = FORMULIEREN[soort].velden;
  const waarden: [string, string][] = [];
  const ingevuld: { naam: string; label: string; waarde: string }[] = [];
  let cv: File | null = null;

  for (const v of velden) {
    const ruw = data.get(v.naam);
    if (v.type === "file") {
      const bestand = ruw instanceof File && ruw.size > 0 ? ruw : null;
      if (!bestand) {
        if (v.verplicht) return fout(m.cv, 400, v.naam);
        continue;
      }
      const naam = bestand.name.toLowerCase();
      if (!CV_EXTENSIES.some((e) => naam.endsWith(e))) return fout(m.cvType, 400, v.naam);
      if (bestand.size > CV_MAX_BYTES) return fout(m.cvGroot, 400, v.naam);
      if (!(await echtCv(bestand))) return fout(m.cvType, 400, v.naam);
      cv = bestand;
      continue;
    }
    let waarde = typeof ruw === "string" ? ruw.trim() : "";
    if (v.type !== "textarea") waarde = eenRegel(waarde);
    if (!waarde) {
      if (v.verplicht) return fout(m.vulIn(v.label), 400, v.naam);
      continue;
    }
    // "www.linkedin.com/in/naam" is wat mensen typen: https:// zelf toevoegen.
    if (v.type === "url" && /^[a-z0-9-]+(\.[a-z0-9-]+)+(\/\S*)?$/i.test(waarde)) waarde = `https://${waarde}`;
    if (v.max && waarde.length > v.max) return fout(m.teLang(v.label), 400, v.naam);
    if (v.type === "email" && !EMAIL.test(waarde)) return fout(m.email, 400, v.naam);
    if (v.type === "url" && !/^https?:\/\/\S+$/i.test(waarde)) return fout(m.url, 400, v.naam);
    if (v.type === "date" && !/^\d{4}-\d{2}-\d{2}$/.test(waarde)) return fout(m.datum(v.label), 400, v.naam);
    if (v.type === "select" && !v.opties?.includes(waarde)) return fout(m.kies(v.label), 400, v.naam);
    const nl = nlVelden.find((x) => x.naam === v.naam) ?? v;
    const keuze = v.type === "select" ? nl.opties?.[v.opties!.indexOf(waarde)] ?? waarde : waarde;
    waarden.push([nl.label, keuze]);
    ingevuld.push({ naam: v.naam, label: nl.label, waarde: keuze });
  }

  const veld = (naam: string) => {
    const v = nlVelden.find((x) => x.naam === naam);
    return waarden.find(([l]) => l === v?.label)?.[1] ?? "";
  };
  const naam = veld("naam");
  const email = veld("email");
  const vacature = eenRegel(String(data.get("vacature") ?? "")).slice(0, 200);
  const pagina = eenRegel(String(data.get("pagina") ?? "")).slice(0, 200);

  // Toestemming voor nieuws en vacatures: optioneel; de zin die de bezoeker zag gaat mee als bewijs.
  const toestemming =
    data.get("nieuws") === "ja"
      ? `[${taal}] ${eenRegel(String(data.get("nieuws_tekst") ?? "")).slice(0, 300) || ui(taal).formulier.nieuws}`
      : null;

  // Zelfde gegevens als bij de meting (/api/m), zodat het beheer de herkomst van de lead vindt.
  const bezoek = { ip: ip === "onbekend" ? "" : ip, ua: req.headers.get("user-agent") ?? "", host: host.replace(/:\d+$/, "") };
  const leadId = randomUUID();
  const naarBeheer = () => stuurNaarBeheer({ id: leadId, soort, taal, velden: ingevuld, vacature, pagina, cv, toestemming, bezoek });
  const mailTags = (type: "melding" | "bevestiging") => process.env.LEADS_GEHEIM && BEHEER_URL ? {
    tags: [{ name: "specified_lead", value: leadId }, { name: "specified_mail", value: type }],
  } : {};
  /**
   * Als de mail niet vertrekt: de lead meteen bewaren. Lukt dat, dan is de
   * aanvraag toch binnen (in het beheer) en hoeft de bezoeker niets opnieuw te doen.
   */
  const bewaarLeadNu = async (reden: unknown): Promise<boolean> => {
    after(() => meldFout(reden, { bron: "route", route: "/api/formulier", methode: "POST" }));
    try {
      return await naarBeheer();
    } catch (err) {
      after(() => meldFout(err, { bron: "lead-doorsturen", route: "/api/formulier", methode: "POST" }));
      return false;
    }
  };

  // Kopie naar de pipeline in het beheer, na het antwoord aan de bezoeker.
  const bewaarLead = () =>
    after(async () => {
      try {
        await naarBeheer();
      } catch (err) {
        await meldFout(err, { bron: "lead-doorsturen", route: "/api/formulier", methode: "POST" });
      }
    });

  const sleutel = process.env.RESEND_API_KEY;
  const aan = process.env.FORMULIER_AAN;
  if (!sleutel || !aan) {
    // Lokaal en op een testomgeving zonder sleutels: het formulier is te
    // testen, maar er vertrekt niets. In productie is dit een echte fout.
    if (process.env.VERCEL_ENV !== "production" && process.env.NODE_ENV !== "production") {
      console.info(`[formulier] ${soort} van ${email} (niet gemaild: RESEND_API_KEY of FORMULIER_AAN ontbreekt)`);
      bewaarLead();
      return NextResponse.json({ ok: true, test: true });
    }
    const reden = new Error("Formulier ontvangen, maar RESEND_API_KEY of FORMULIER_AAN ontbreekt; niet gemaild");
    if (await bewaarLeadNu(reden)) return NextResponse.json({ ok: true });
    return fout(m.nietIngesteld, 503);
  }

  const van = process.env.FORMULIER_VAN || "Specified website <onboarding@resend.dev>";
  // Logo en links in de mail wijzen naar de site waarop het formulier ingevuld is.
  const site = `https://${req.headers.get("host")}`;
  const tijdstip = new Date().toLocaleString("nl-BE", { timeZone: "Europe/Brussels" });
  const titel = SOORT_TITEL[soort] + (vacature ? `: ${vacature}` : "");
  const regels = [
    titel,
    "",
    ...waarden.map(([l, w]) => (w.includes("\n") ? `${l}:\n${w}\n` : `${l}: ${w}`)),
    "",
    cv ? `Cv in bijlage: ${cv.name}` : null,
    pagina ? `Verstuurd vanaf: ${pagina}` : null,
    toestemming ? "Nieuws en vacatures: ja, toestemming gegeven" : null,
    taal === "en" ? "Taal: Engels (de bezoeker gebruikte de Engelse site; antwoord liefst in het Engels)" : null,
    `Tijdstip: ${tijdstip}`,
    "",
    "Antwoorden op deze mail gaat rechtstreeks naar de afzender.",
  ].filter((r) => r !== null);

  try {
    await stuur(sleutel, {
      from: van,
      ...mailTags("melding"),
      to: aan.split(",").map((a) => a.trim()).filter(Boolean),
      reply_to: email,
      subject: eenRegel(`${titel}, ${naam}`).slice(0, 180),
      text: regels.join("\n"),
      html: meldingHtml({ soort, titel: SOORT_TITEL[soort], vacature, naam, waarden: toestemming ? [...waarden, ["Nieuws en vacatures", "Ja, toestemming gegeven"]] : waarden, cvNaam: cv?.name ?? null, pagina, engels: taal === "en", tijdstip, site, beheer: BEHEER_URL }),
      ...(cv
        ? { attachments: [{ filename: cv.name.replace(/[^\w.\- ]+/g, "_").slice(-120), content: Buffer.from(await cv.arrayBuffer()).toString("base64") }] }
        : {}),
    });
  } catch (err) {
    if (await bewaarLeadNu(err)) return NextResponse.json({ ok: true });
    return fout(m.mislukt, 502);
  }

  bewaarLead();

  const testNaar = process.env.FORMULIER_TEST_NAAR?.trim();
  // De bevestiging mag het formulier niet laten mislukken: de aanvraag is binnen.
  after(async () => {
    try {
      await stuur(sleutel, {
        from: process.env.FORMULIER_BEVESTIGING_VAN?.trim() || van,
        ...mailTags("bevestiging"),
        // Zolang specified.be niet geverifieerd is bij Resend, bezorgt Resend alleen
        // bij de eigenaar van het account. FORMULIER_TEST_NAAR stuurt de bevestiging
        // dan daarheen, met het echte adres in het onderwerp. Weghalen na de verificatie.
        to: [testNaar || email],
        reply_to: process.env.FORMULIER_ANTWOORD || "info@specified.be",
        subject: testNaar ? `[Test, bevestiging voor ${email}] ${m.onderwerp(soort)}` : m.onderwerp(soort),
        text: [
          m.dag,
          "",
          formulieren(taal)[soort].bedankt,
          "",
          m.automatisch,
          "",
          "Specified NV",
          m.adres,
          "specified.be",
        ].filter((r) => r !== null).join("\n"),
        html: bevestigingHtml({ taal, kop: m.kop, dag: m.dag, bedankt: formulieren(taal)[soort].bedankt, automatisch: m.automatisch, adres: m.adres, site }),
      });
    } catch (err) {
      await meldFout(err, { bron: "bevestigingsmail", route: "/api/formulier", methode: "POST" });
    }
  });

  return NextResponse.json({ ok: true });
}
