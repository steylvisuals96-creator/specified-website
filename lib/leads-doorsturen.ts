import "server-only";
import { BEHEER_URL } from "./beheer";
import type { Soort } from "./formulieren";

/** Website-formulier naar bron in het beheer (public.leads.bron). */
const BRON: Record<Soort, string> = {
  sollicitatie: "sollicitatie",
  "open-sollicitatie": "open",
  contact: "contact",
  aanvraag: "aanvraag",
};

/** Velden met een eigen kolom in het beheer; de rest gaat als label → waarde mee. */
const KOLOMMEN = new Set(["naam", "email", "telefoon", "bedrijf", "bericht"]);

export type Doorsturen = {
  id: string;
  soort: Soort;
  taal: string;
  /** Ingevulde velden: technische naam, Nederlands label en waarde. */
  velden: { naam: string; label: string; waarde: string }[];
  vacature: string;
  pagina: string;
  cv: File | null;
  /** Vakje "nieuws en vacatures" aangevinkt, met de letterlijke zin als bewijs. */
  toestemming: string | null;
  /**
   * Alleen om in het beheer de dagcode van de bezoeker te berekenen en zo de herkomst
   * (eerste bezoek van die dag) te vinden; het beheer bewaart ip en browser niet.
   */
  bezoek?: { ip: string; ua: string; host: string };
};

/**
 * Stuurt een verstuurd formulier door naar het beheer, dat het als lead in de
 * pipeline zet (beheer/app/api/leads/route.ts). De mail is al vertrokken; dit
 * is een kopie. Gooit bij een fout, zodat de aanroeper die kan melden.
 * Zonder LEADS_GEHEIM of beheer-adres gebeurt er niets (geeft false).
 */
export async function stuurNaarBeheer(f: Doorsturen): Promise<boolean> {
  const geheim = process.env.LEADS_GEHEIM;
  if (!geheim || !BEHEER_URL) return false;

  const fd = new FormData();
  fd.set("id", f.id);
  fd.set("bron", BRON[f.soort]);
  fd.set("taal", f.taal);
  const extra: Record<string, string> = {};
  for (const v of f.velden) {
    if (KOLOMMEN.has(v.naam)) fd.set(v.naam, v.waarde);
    else extra[v.label] = v.waarde;
  }
  fd.set("velden", JSON.stringify(extra));
  // Contactformulier van een sollicitant: in de pipeline van de kandidaten.
  if (f.soort === "contact") {
    const afzender = f.velden.find((v) => v.naam === "afzender")?.waarde;
    if (afzender === "Sollicitant") fd.set("soort", "kandidaat");
  }
  if (f.vacature) fd.set("vacature", f.vacature);
  if (f.pagina) fd.set("pagina", f.pagina);
  // Als bestand (multipart), niet als base64: dat zou een cv van 4 MB boven de limiet van Vercel duwen.
  if (f.cv) fd.set("cv", f.cv, f.cv.name);
  if (f.bezoek) {
    fd.set("ip", f.bezoek.ip);
    fd.set("ua", f.bezoek.ua);
    fd.set("host", f.bezoek.host);
  }
  if (f.toestemming) {
    fd.set("marketing", "ja");
    fd.set("marketing_tekst", f.toestemming);
  }

  const res = await fetch(`${BEHEER_URL.replace(/\/$/, "")}/api/leads`, {
    method: "POST",
    headers: { Authorization: `Bearer ${geheim}` },
    body: fd,
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new Error(`Beheer bewaarde de lead niet (${res.status}): ${(await res.text()).slice(0, 200)}`);
  return true;
}
