import "server-only";
import { createSign } from "node:crypto";
import { createGateway, generateText } from "ai";
import { SEO_PAGINAS, type Bron, type ZoekSignaal } from "./config";

const DAG = 86_400_000;
const GOOGLE_TOKEN = "https://oauth2.googleapis.com/token";
const VAKBRONNEN = [
  "agoria.be", "vlaio.be", "sirris.be", "buildwise.be", "essenscia.be", "vib.be",
  "imec.be", "vdab.be", "vlaanderen.be", "economie.fgov.be", "indumation.be",
  "food.be", "europa.eu", "flux50.com",
];
/** Vacaturesites en vacatureportalen leveren geen vakinhoud. */
const GEEN_VAKINHOUD = /\/eures\/|jv-details|\/vacature|\/jobs?\//i;
/** Modellen die de zoekopdrachten uitvoeren: goedkoop, want ze schrijven niets. */
const ZOEKMODELLEN = ["openai/gpt-5.4-mini", "google/gemini-3-flash", "openai/gpt-5-mini"];
const ZOEKRONDES = [
  ["industriële automatisering PLC retrofit", "elektromechanisch onderhoud betrouwbaarheid"],
  ["engineering farmaceutische productie validatie", "onderhoud voedingsindustrie productie"],
  ["engineering infrastructuur BIM werf", "elektrische engineering laagspanning industrie"],
  ["energie-efficiëntie industriële installaties", "project engineering industriële productie"],
];

export function weekStart(nu = new Date()) {
  const utc = new Date(Date.UTC(nu.getUTCFullYear(), nu.getUTCMonth(), nu.getUTCDate()));
  utc.setUTCDate(utc.getUTCDate() - ((utc.getUTCDay() + 6) % 7));
  return utc.toISOString().slice(0, 10);
}

const datum = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export async function providerJson<T>(label: string, url: string, opties: RequestInit, timeout: number): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, { ...opties, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(timeout) });
  } catch {
    throw new Error(`${label} was niet bereikbaar of antwoordde te laat.`);
  }
  if (!res.ok) throw new Error(`${label} gaf HTTP ${res.status}.`);
  try {
    return await res.json() as T;
  } catch {
    throw new Error(`${label} gaf geen geldig antwoord.`);
  }
}

type GoogleRij = { keys?: string[]; clicks: number; impressions: number; ctr: number; position: number };

export type GoogleKoppeling = { property: string; email: string; sleutel: string };

/** Toegangstoken (alleen lezen) voor Search Console, via een serviceaccount. */
export async function googleToken(google: GoogleKoppeling, nu = new Date()): Promise<string> {
  const uitgifte = Math.floor(nu.getTime() / 1000);
  const enc = (obj: object) => Buffer.from(JSON.stringify(obj)).toString("base64url");
  const jwt = `${enc({ alg: "RS256", typ: "JWT" })}.${enc({
    iss: google.email,
    scope: "https://www.googleapis.com/auth/webmasters.readonly",
    aud: GOOGLE_TOKEN,
    iat: uitgifte,
    exp: uitgifte + 900,
  })}`;
  let assertion: string;
  try {
    assertion = `${jwt}.${createSign("RSA-SHA256").update(jwt).sign(google.sleutel, "base64url")}`;
  } catch {
    throw new Error("De privésleutel van Google Search Console kon niet worden gelezen.");
  }
  const token = await providerJson<{ access_token?: string }>("Google OAuth", GOOGLE_TOKEN, {
    method: "POST",
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }),
  }, 10_000);
  if (!token.access_token) throw new Error("Google OAuth gaf geen toegangstoken.");
  return token.access_token;
}

export async function zoekSignalen(site: string, google: GoogleKoppeling, nu: Date) {
  const toegang = await googleToken(google, nu);

  // Laat recente, onvolledige dagen weg. Google geeft datums in Pacific Time terug.
  const periode = { start: datum(nu.getTime() - 30 * DAG), einde: datum(nu.getTime() - 3 * DAG) };
  const data = await providerJson<{ rows?: GoogleRij[] }>("Google Search Console",
    `https://searchconsole.googleapis.com/webmasters/v3/sites/${encodeURIComponent(google.property)}/searchAnalytics/query`, {
      method: "POST",
      headers: { Authorization: `Bearer ${toegang}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        startDate: periode.start, endDate: periode.einde, type: "web", dataState: "final",
        dimensions: ["page", "query"], rowLimit: 500,
        dimensionFilterGroups: [{ filters: [{ dimension: "country", operator: "equals", expression: "bel" }] }],
      }),
    }, 12_000);

  const perPagina = new Map<string, ZoekSignaal>();
  for (const rij of data.rows ?? []) {
    const [url, term] = rij.keys ?? [];
    const pad = SEO_PAGINAS.find((p) => url === `${site}${p}` || (p === "/" && url === site));
    if (!pad || !term?.trim() || /@|(?:\d[ .+-]*){7}/.test(term) || ![rij.clicks, rij.impressions, rij.ctr, rij.position].every(Number.isFinite)) continue;
    const bestaand = perPagina.get(pad);
    if (rij.impressions < 50 || rij.ctr > 0.025 || rij.position < 4 || rij.position > 20) continue;
    if (bestaand && bestaand.vertoningen >= rij.impressions) continue;
    perPagina.set(pad, {
      pad, zoekterm: term.trim().slice(0, 140), vertoningen: rij.impressions, klikken: rij.clicks,
      positie: rij.position, ctr: rij.ctr,
    });
  }
  return { periode, signalen: Array.from(perPagina.values()).sort((a, b) => b.vertoningen - a.vertoningen) };
}

function bronUrl(input: string) {
  try {
    const url = new URL(input);
    if (url.protocol !== "https:" || url.username || url.password || url.port || url.pathname === "/") return null;
    if (!VAKBRONNEN.some((domein) => url.hostname === domein || url.hostname.endsWith(`.${domein}`))) return null;
    if (GEEN_VAKINHOUD.test(url.pathname)) return null;
    url.hash = "";
    for (const key of [...url.searchParams.keys()]) {
      if (/^(utm_|gclid$|fbclid$)/i.test(key)) url.searchParams.delete(key);
    }
    return url.href.length <= 500 ? url : null;
  } catch {
    return null;
  }
}

export function organisatie(bron: Pick<Bron, "url">) {
  const host = new URL(bron.url).hostname;
  return VAKBRONNEN.find((domein) => host === domein || host.endsWith(`.${domein}`)) ?? host;
}

type ZoekResultaat = { url?: string; title?: string | null; excerpts?: string[] };

/** Zoekfragment zonder Markdown en menuresten, op één regel. */
const fragmentTekst = (excerpts: string[] = []) =>
  excerpts.join(" ").replace(/[#*_>`|[\]]+/g, " ").replace(/\s+/g, " ").trim();

/**
 * Vakonderzoek via Parallel Search in Vercel AI Gateway. Het model voert alleen
 * de zoekopdrachten uit; de bronnen komen rechtstreeks uit de zoekresultaten,
 * nooit uit tekst van het model, en gaan daarna nog door bronUrl.
 */
export async function vakOnderzoek(sleutel: string, week: string, signalen: ZoekSignaal[], nu: Date) {
  const ronde = Math.floor(Date.parse(week) / (7 * DAG)) % ZOEKRONDES.length;
  const [eerste, tweede] = ZOEKRONDES[ronde];
  const zoekterm = signalen.find((s) => /engineer|elektro|automati|industr|mechan|onderhoud|project/i.test(s.zoekterm))?.zoekterm
    .replace(/[^\p{L}\p{N} -]/gu, "").split(/\s+/).slice(0, 7).join(" ").trim();
  const opdrachten = [...new Set([eerste, tweede, `${zoekterm || tweede} Vlaanderen`])];
  const gateway = createGateway({ apiKey: sleutel });
  const zoek = gateway.tools.parallelSearch({
    // Alleen een modus in de configuratie maakt de zoekopdracht gratis (tot 31 januari 2027, daarna $5 per 1.000).
    mode: "fast",
    maxResults: 10,
    location: "be",
    sourcePolicy: { includeDomains: VAKBRONNEN.filter((d) => d !== "vdab.be"), afterDate: datum(nu.getTime() - 2 * 365 * DAG) },
    excerpts: { maxCharsPerResult: 700 },
  });

  let rijen: ZoekResultaat[] | null = null;
  let laatste: unknown;
  for (const model of ZOEKMODELLEN) {
    try {
      const uit = await generateText({
        model: gateway(model),
        system: "Je voert zoekopdrachten uit voor vakonderzoek. Doe voor elk gevraagd onderwerp precies één zoekopdracht, in het Nederlands, naar vakartikels en praktijkuitleg van Vlaamse en Europese vakorganisaties. Antwoord daarna alleen met: klaar.",
        prompt: opdrachten.map((o, i) => `${i + 1}. ${o}`).join("\n"),
        tools: { zoek },
        toolChoice: "required",
        stopWhen: ({ steps }) => steps.length >= 2,
        maxOutputTokens: 400,
        abortSignal: AbortSignal.timeout(70_000),
      });
      rijen = uit.steps.flatMap((stap) => stap.content)
        .filter((deel) => deel.type === "tool-result")
        .flatMap((deel) => ((deel.output as { results?: ZoekResultaat[] } | undefined)?.results ?? []));
      break;
    } catch (fout) {
      laatste = fout;
    }
  }
  if (!rijen) {
    console.error("[seo] Zoeken via AI Gateway mislukt.", laatste instanceof Error ? laatste.message.slice(0, 300) : laatste);
    throw new Error("Het zoeken naar vakbronnen via Vercel AI Gateway is mislukt.");
  }

  const bronnen = new Map<string, Bron>();
  for (const item of rijen) {
    const url = bronUrl(item.url ?? "");
    const fragment = fragmentTekst(item.excerpts);
    if (!url || bronnen.has(url.href) || !item.title?.trim() || fragment.length < 40) continue;
    bronnen.set(url.href, { url: url.href, titel: item.title.trim().slice(0, 180), fragment: fragment.slice(0, 480) });
  }

  // Bewaar genoeg verschillende organisaties als een zoekopdracht één site domineert.
  const aantal = new Map<string, number>();
  return [...bronnen.values()].filter((bron) => {
    const site = organisatie(bron);
    const n = aantal.get(site) ?? 0;
    aantal.set(site, n + 1);
    return n < 3;
  }).slice(0, 18);
}
