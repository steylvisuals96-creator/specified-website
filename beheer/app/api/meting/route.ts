import { timingSafeEqual } from "node:crypto";
import { supabaseAdmin } from "@/lib/supabase/server";
import { leesMelding } from "@/lib/statistiek/melding";
import { kanaalVan } from "@/lib/statistiek/kanaal";
import { isBot, toestelVan } from "@/lib/statistiek/toestel";

/**
 * Ontvangt een melding van de website (server naar server, via /api/m op de website):
 * een paginaweergave, een klik of een snelheidsmeting. Beveiligd met METING_GEHEIM
 * (in beide Vercel-projecten gelijk). IP-adres en user agent worden alleen gebruikt
 * om de bezoekerscode van de dag te berekenen en nooit bewaard.
 */
export const runtime = "nodejs";

const MAX_BYTES = 4096;
const LIMIET_PER_UUR = 120;
const tellers = new Map<string, { aantal: number; tot: number }>();

const leeg = (status = 204) => new Response(null, { status });

function toegestaan(req: Request) {
  const geheim = process.env.METING_GEHEIM;
  const ontvangen = Buffer.from(req.headers.get("authorization") ?? "");
  const verwacht = Buffer.from(`Bearer ${geheim ?? ""}`);
  return Boolean(geheim && geheim.length >= 32 && ontvangen.length === verwacht.length && timingSafeEqual(ontvangen, verwacht));
}

const hosts = () =>
  (process.env.METING_HOSTS ?? "specified.be,www.specified.be")
    .split(",")
    .map((h) => h.trim().toLowerCase())
    .filter(Boolean);

/** Eenvoudige limiet per bezoekerscode, per serverinstantie (zoals het formulier per IP). */
function teVeel(code: string, nu = Date.now()) {
  const t = tellers.get(code);
  if (!t || t.tot < nu) {
    if (tellers.size > 5000) tellers.clear();
    tellers.set(code, { aantal: 1, tot: nu + 3_600_000 });
    return false;
  }
  t.aantal += 1;
  return t.aantal > LIMIET_PER_UUR;
}

const tekst = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");

export async function POST(req: Request) {
  if (!toegestaan(req)) return leeg(401);
  const ruw = await req.text();
  if (ruw.length > MAX_BYTES) return leeg(400);
  let body: Record<string, unknown>;
  try {
    const p = JSON.parse(ruw);
    if (!p || typeof p !== "object" || Array.isArray(p)) return leeg(400);
    body = p;
  } catch {
    return leeg(400);
  }
  const melding = leesMelding(body.melding);
  if (!melding) return leeg(400);

  const ua = tekst(body.ua, 500);
  const host = tekst(body.host, 200).toLowerCase().replace(/:\d+$/, "");
  const ip = tekst(body.ip, 100);
  const land = /^[A-Z]{2}$/.test(tekst(body.land, 2)) ? tekst(body.land, 2) : null;
  if (isBot(ua) || !hosts().includes(host)) return leeg();

  const db = supabaseAdmin({ timeout: 4000 });
  if (melding.soort === "vital") {
    const { error } = await db.from("meting_vitals").insert({ pad: melding.pad, toestel: toestelVan(ua), naam: melding.naam, waarde: melding.waarde });
    if (error) console.error("meting vital", error.message);
    return leeg();
  }

  const { data: code, error: fout } = await db.rpc("meting_code", { p_ip: ip, p_ua: ua, p_host: host });
  if (fout || typeof code !== "string") {
    console.error("meting code", fout?.message);
    return leeg();
  }
  if (teVeel(code)) return leeg();

  const { error } =
    melding.soort === "weergave"
      ? await db.from("meting_weergaven").insert({
          pad: melding.pad,
          taal: melding.taal,
          kanaal: kanaalVan({ verwijzerHost: melding.verwijzer, utmSource: melding.utm.source, utmMedium: melding.utm.medium, eigenHost: host }),
          verwijzer: melding.verwijzer && melding.verwijzer.replace(/^www\./, "") !== host.replace(/^www\./, "") ? melding.verwijzer : null,
          utm_source: melding.utm.source,
          utm_medium: melding.utm.medium,
          utm_campaign: melding.utm.campaign,
          toestel: toestelVan(ua),
          land,
          bezoeker: code,
        })
      : await db.from("meting_gebeurtenissen").insert({ soort: melding.klik, pad: melding.pad, bezoeker: code });
  if (error) console.error("meting opslaan", error.message);
  return leeg();
}
