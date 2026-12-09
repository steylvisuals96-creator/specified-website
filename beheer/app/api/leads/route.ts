import { randomUUID, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";
import { r2Ingesteld, verwijderBestand, zetBestand } from "@/lib/r2";
import { SOORT_VAN_BRON } from "@/lib/leads";
import { uuidOfNull } from "@/lib/formulier";
import { herkomstVoorLead, type EersteBezoek, type Herkomst } from "@/lib/statistiek/melding";

/**
 * Ontvangt een ingevuld formulier van de website (server naar server) en
 * bewaart het als lead. De website mailt eerst zoals altijd; dit is een kopie
 * voor de pipeline in het beheer. Beveiligd met LEADS_GEHEIM (in beide
 * Vercel-projecten gelijk). Alles wordt hier opnieuw gecontroleerd, want de
 * insert loopt met de geheime sleutel en omzeilt RLS.
 */
export const runtime = "nodejs";

const CV_MAX = 4 * 1024 * 1024;
const CV: Record<string, { bytes: number[]; mime: string }> = {
  ".pdf": { bytes: [0x25, 0x50, 0x44, 0x46, 0x2d], mime: "application/pdf" },
  ".docx": { bytes: [0x50, 0x4b, 0x03, 0x04], mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" },
  ".doc": { bytes: [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1], mime: "application/msword" },
};

/**
 * Herkomst van een websitelead: dagcode uit ip, browser en host (zoals bij de meting),
 * dan de eerste paginaweergave van die bezoeker vandaag. Hoogstens 1,5 s; bij een fout of
 * zonder bezoek "onbekend". Mag het bewaren van de lead nooit tegenhouden.
 */
async function herkomstOpvragen(ip: string | null, ua: string | null, host: string | null): Promise<Herkomst> {
  // Zelfde invoer als /api/meting (een leeg ip mag daar ook), anders vindt de code het bezoek niet.
  if (!ua || !host) return herkomstVoorLead(null);
  try {
    const signaal = AbortSignal.timeout(1500);
    const db = supabaseAdmin();
    const { data: code, error } = await db.rpc("meting_code", { p_ip: ip ?? "", p_ua: ua, p_host: host.toLowerCase() }).abortSignal(signaal);
    if (error || typeof code !== "string") return herkomstVoorLead(null);
    const { data, error: fout2 } = await db.rpc("meting_eerste_bezoek", { p_code: code }).abortSignal(signaal);
    if (fout2 || !Array.isArray(data) || data.length === 0) return herkomstVoorLead(null);
    return herkomstVoorLead(data[0] as EersteBezoek);
  } catch {
    return herkomstVoorLead(null);
  }
}

const fout = (boodschap: string, status = 400) => NextResponse.json({ ok: false, fout: boodschap }, { status });

function toegestaan(req: Request) {
  const geheim = process.env.LEADS_GEHEIM;
  const ontvangen = Buffer.from(req.headers.get("authorization") ?? "");
  const verwacht = Buffer.from(`Bearer ${geheim ?? ""}`);
  return Boolean(geheim && geheim.length >= 32 && ontvangen.length === verwacht.length && timingSafeEqual(ontvangen, verwacht));
}

export async function POST(req: Request) {
  if (!toegestaan(req)) return fout("Niet toegestaan.", 401);

  let data: FormData;
  try {
    data = await req.formData();
  } catch {
    return fout("Onleesbaar verzoek.", 413);
  }
  const tekst = (naam: string, max: number) => {
    const v = data.get(naam);
    return typeof v === "string" ? v.replace(/\r\n/g, "\n").trim().slice(0, max) || null : null;
  };

  const bron = tekst("bron", 20);
  if (!bron || !Object.hasOwn(SOORT_VAN_BRON, bron)) return fout("Onbekende bron.");
  // Het contactformulier vraagt of het een bedrijf of een sollicitant is; de rest volgt de bron.
  const soort = bron === "contact" && tekst("soort", 10) === "kandidaat" ? "kandidaat" : SOORT_VAN_BRON[bron as keyof typeof SOORT_VAN_BRON];
  const naam = tekst("naam", 160);
  if (!naam) return fout("Naam ontbreekt.");

  let velden: Record<string, string> = {};
  try {
    const ruw = JSON.parse(tekst("velden", 16000) ?? "{}");
    if (ruw && typeof ruw === "object" && !Array.isArray(ruw)) {
      velden = Object.fromEntries(
        Object.entries(ruw)
          .filter(([k, v]) => typeof v === "string" && k.length <= 120)
          .slice(0, 30)
          .map(([k, v]) => [k, (v as string).slice(0, 2000)]),
      );
    }
  } catch {
    /* zonder extra velden verder */
  }

  const aangebodenId = tekst("id", 40);
  const id = aangebodenId ? uuidOfNull(aangebodenId) : randomUUID();
  if (!id) return fout("Ongeldig leadnummer.");
  let cvSleutel: string | null = null;
  let cvNaam: string | null = null;
  const bestand = data.get("cv");
  if (bestand instanceof File && bestand.size > 0) {
    const laag = bestand.name.toLowerCase();
    const ext = Object.keys(CV).find((e) => laag.endsWith(e));
    if (!ext || bestand.size > CV_MAX) return fout("Ongeldig cv.");
    const begin = new Uint8Array(await bestand.slice(0, CV[ext].bytes.length).arrayBuffer());
    if (!CV[ext].bytes.every((b, i) => begin[i] === b)) return fout("Ongeldig cv.");
    cvNaam = bestand.name.replace(/[^\w.\- ]+/g, "_").slice(-120);
    // Zonder R2 (lokaal) toch de lead bewaren; het cv zit dan alleen in de mail.
    if (r2Ingesteld()) {
      const veilig = cvNaam.replace(/\s+/g, "-").replace(/[^\w.-]/g, "") || `cv${ext}`;
      cvSleutel = `cv/${id}/${veilig}`;
      await zetBestand(cvSleutel, await bestand.arrayBuffer(), CV[ext].mime, AbortSignal.timeout(15_000), { prive: true });
    } else {
      velden["Cv"] = `${cvNaam} (alleen in de mail; R2 niet ingesteld)`;
      cvNaam = null;
    }
  }

  const taal = tekst("taal", 2) === "en" ? "en" : "nl";
  const herkomst = await herkomstOpvragen(tekst("ip", 100), tekst("ua", 500), tekst("host", 200));
  const { error } = await supabaseAdmin({ timeout: 10_000 })
    .from("leads")
    .insert({
      id,
      soort,
      bron,
      naam,
      email: tekst("email", 200),
      telefoon: tekst("telefoon", 60),
      bedrijf: tekst("bedrijf", 200),
      vacature: tekst("vacature", 200),
      bericht: tekst("bericht", 6000),
      pagina: tekst("pagina", 300),
      taal,
      velden,
      cv_sleutel: cvSleutel,
      cv_naam: cvSleutel ? cvNaam : null,
      // Tijdstip zet de database zelf (trigger lead_toestemming).
      marketing_toestemming: tekst("marketing", 3) === "ja",
      marketing_tekst: tekst("marketing", 3) === "ja" ? tekst("marketing_tekst", 400) : null,
      ...herkomst,
    });
  if (error) {
    if (cvSleutel) await verwijderBestand(cvSleutel).catch(() => {});
    console.error("[leads] bewaren mislukt", error.code, error.message);
    return fout("Bewaren mislukt.", 500);
  }
  return NextResponse.json({ ok: true, id }, { headers: { "Cache-Control": "no-store" } });
}
