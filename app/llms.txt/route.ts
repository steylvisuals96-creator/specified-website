import { SITE_URL } from "@/lib/site";
import { getBlogPosts } from "@/lib/blog";
import { getVacatures } from "@/lib/vacatures";
import { getPagina } from "@/lib/paginas";
import { CONTACT, BEDRIJF, DIENSTENLIJST, PROFIELEN, SECTOREN, CERTIFICATEN, META } from "@/lib/inhoud";
import { lokaalPad } from "@/lib/taal";

/**
 * /llms.txt (llmstxt.org): een korte, leesbare samenvatting van Specified voor
 * AI-assistenten (GEO). Feiten uit lib/inhoud.ts, vragen uit het beheer (FAQ),
 * vacatures en blog uit Supabase. Elk uur opnieuw opgebouwd, net als de sitemap.
 * De proxy laat adressen met een extensie met rust, dus dit valt niet onder [taal].
 */
export const revalidate = 3600;

const url = (pad: string) => `${SITE_URL}${pad === "/" ? "" : pad}`;
const regel = (s: string) => s.replace(/\s+/g, " ").trim();

export async function GET() {
  const [faq, vacatures, posts] = await Promise.all([
    getPagina("faq", "nl"),
    getVacatures(50, "nl").catch(() => []),
    getBlogPosts("nl").catch(() => []),
  ]);
  const open = vacatures.filter((v) => !v.ingevuld);
  const vragen = [1, 2, 3].flatMap((n) => (faq[`groep${n}`] as { vraag: string; antwoord: string }[]) ?? []);

  const delen = [
    "# Specified",
    "",
    `> ${regel(META.beschrijving)} Gevestigd in Kontich (provincie Antwerpen), actief in Vlaanderen.`,
    "",
    `Specified (${BEDRIJF.naam}, ondernemingsnummer ${BEDRIJF.ondernemingsnummer}) is een engineering consultancy. Eigen consultants van Specified werken op locatie bij klanten (detachering). Specified organiseert de opdracht, blijft hun aanspreekpunt en volgt de samenwerking op.`,
    "",
    `- Diensten: ${DIENSTENLIJST.map((d) => d.titel.toLowerCase()).join(", ")}`,
    `- Profielen: ${PROFIELEN.join(", ")}`,
    `- Sectoren: ${SECTOREN.join(", ")}`,
    `- Attesten van de consultants: ${CERTIFICATEN.join(", ")}`,
    `- Adres: ${CONTACT.straat}, ${CONTACT.postcode}, België`,
    `- Contact: ${CONTACT.email}, ${CONTACT.telefoon}`,
    "",
    "## Pagina's",
    "",
    `- [Home](${url("/")}): wie Specified is, disciplines, recente vacatures en team`,
    `- [Voor bedrijven](${url("/voor-bedrijven")}): een consultant aanvragen, diensten, profielen en werkwijze`,
    `- [Voor engineers](${url("/voor-engineers")}): werken als consultant bij Specified en het sollicitatietraject`,
    `- [Vacatures](${url("/vacatures")}): alle openstaande jobs`,
    `- [Open sollicitatie](${url("/open-sollicitatie")}): solliciteren buiten de vacatures`,
    `- [Veelgestelde vragen](${url("/faq")}): antwoorden voor engineers en bedrijven`,
    `- [Contact](${url("/contact")}): adres, e-mail en telefoon`,
    "",
  ];

  if (open.length) {
    delen.push("## Openstaande vacatures", "");
    for (const v of open) delen.push(`- [${regel(v.titel)}](${url(`/vacatures/${v.slug}`)})${v.locatie ? `: ${regel(v.locatie)}` : ""}`);
    delen.push("");
  }

  if (vragen.length) {
    delen.push("## Veelgestelde vragen", "");
    for (const q of vragen) delen.push(`### ${regel(q.vraag)}`, "", regel(q.antwoord), "");
  }

  if (posts.length) {
    delen.push("## Blog", "");
    for (const p of posts) delen.push(`- [${regel(p.titel)}](${url(`/blog/${p.slug}`)})${p.samenvatting ? `: ${regel(p.samenvatting)}` : ""}`);
    delen.push("");
  }

  delen.push(
    "## English",
    "",
    `- [Home](${url(lokaalPad("en", "/"))})`,
    `- [For companies](${url(lokaalPad("en", "/voor-bedrijven"))})`,
    `- [For engineers](${url(lokaalPad("en", "/voor-engineers"))})`,
    `- [Jobs](${url(lokaalPad("en", "/vacatures"))})`,
    `- [Frequently asked questions](${url(lokaalPad("en", "/faq"))})`,
    "",
  );

  return new Response(delen.join("\n"), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
