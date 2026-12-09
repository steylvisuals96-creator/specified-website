import "server-only";
import { SOORT_TITEL, type Soort } from "./formulieren";
import type { Taal } from "./taal";

/**
 * HTML-mails in de huisstijl van Specified (DESIGN.md): olijfzwart canvas,
 * bot-witte tekst, limoen als enige accent, Bebas Neue in kapitalen voor de
 * kop en IBM Plex Sans met Arial als terugval voor de tekst. Alles met
 * inline stijlen en tabellen, want dat is wat mailprogramma's betrouwbaar tonen.
 * Ingevulde waarden worden altijd ge-escaped.
 *
 * De kop is een afbeelding in Bebas Neue (public/mail/kop-*.png, gemaakt met
 * scripts/mail-koppen.mjs). Beeldproxies laden de PNG’s via het permanente
 * publieke Vercel-adres. De alt-tekst blijft leesbaar als beelden uitstaan.
 */

const K = {
  canvas: "#14140E",
  vlak: "#1D1E16",
  lijn: "#3A3F2A",
  tekst: "#E9E7DD",
  stil: "#A6A496",
  limoen: "#DFFD7B",
};
const MAIL_WEBSITE = "https://specified.be";
const MAIL_BEELDEN = "https://specified-website.vercel.app/mail";
const KOP = "'Arial Narrow',Arial,Helvetica,sans-serif";
const TEKST = "'IBM Plex Sans',Arial,Helvetica,sans-serif";

export const escape = (t: string) =>
  t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
const alinea = (t: string) => escape(t).replace(/\r?\n/g, "<br>");

type Opbouw = {
  taal: Taal;
  /** Verborgen voorbeeldtekst naast het onderwerp in de inbox. */
  voorbeeld: string;
  /** Kop: sleutel van het beeld in public/mail (kop-<sleutel>.png) en de tekst ervan. */
  kop: { sleutel: string; tekst: string; kleur: string };
  /** Optionele regel onder de kop, bv. de vacature. */
  onder?: string;
  inhoud: string;
  voet: string;
};

function opbouw(o: Opbouw): string {
  return `<!DOCTYPE html>
<html lang="${o.taal}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="dark">
<meta name="supported-color-schemes" content="dark">
<title>${escape(o.kop.tekst)}</title>
<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;600&display=swap" rel="stylesheet">
<style>
  body { margin: 0; padding: 0; background: ${K.canvas}; }
  a { color: ${K.tekst}; }
  @media (max-width: 620px) {
    .rand { padding: 28px 22px !important; }
  }
</style>
</head>
<body style="margin:0;padding:0;background:${K.canvas};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:${K.canvas};">${escape(o.voorbeeld)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${K.canvas};">
  <tr><td align="center" style="padding:32px 12px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;">
      <tr><td style="padding:0 4px 28px;">
        <a href="${MAIL_WEBSITE}" style="text-decoration:none;"><img src="${MAIL_BEELDEN}/specified-logo.png" width="145" height="25" alt="Specified" style="display:block;border:0;width:145px;height:auto;font-family:${TEKST};font-size:18px;font-weight:700;color:${K.tekst};"></a>
      </td></tr>
      <tr><td class="rand" style="background:${K.vlak};border:1px solid ${K.lijn};padding:40px 40px 36px;">
        <h1 style="margin:0 0 ${o.onder ? "10px" : "24px"};padding:0;font-size:0;line-height:0;"><img src="${MAIL_BEELDEN}/kop-${escape(o.kop.sleutel)}.png" width="520" height="60" alt="${escape(o.kop.tekst.toUpperCase())}" style="display:block;border:0;width:100%;max-width:520px;height:auto;font-family:${KOP};font-size:28px;line-height:1.2;font-weight:700;color:${o.kop.kleur};"></h1>
        ${o.onder ? `<p style="margin:0 0 24px;font-family:${TEKST};font-size:18px;line-height:1.4;font-weight:600;color:${K.tekst};">${escape(o.onder)}</p>` : ""}
        ${o.inhoud}
      </td></tr>
      <tr><td style="padding:24px 4px 0;font-family:${TEKST};font-size:13px;line-height:1.6;color:${K.stil};">
        ${o.voet}
      </td></tr>
    </table>
  </td></tr>
</table>
</body>
</html>`;
}

const p = (html: string, extra = "") =>
  `<p style="margin:0 0 16px;font-family:${TEKST};font-size:16px;line-height:1.6;color:${K.tekst};${extra}">${html}</p>`;

const MELDING = {
  contact: { onderwerp: "Nieuw bericht via de website", introductie: "Er is een nieuw bericht via de website binnengekomen van" },
  aanvraag: { onderwerp: "Nieuwe aanvraag voor een consultant", introductie: "Er is een nieuwe aanvraag voor een consultant binnengekomen van" },
  sollicitatie: { onderwerp: "Nieuwe sollicitatie", introductie: "Er is een nieuwe sollicitatie binnengekomen van" },
  "open-sollicitatie": { onderwerp: "Nieuwe open sollicitatie", introductie: "Er is een nieuwe open sollicitatie binnengekomen van" },
} satisfies Record<Soort, { onderwerp: string; introductie: string }>;

/** Interne melding met dezelfde informatie in HTML en platte tekst. */
export function formulierMelding(o: {
  soort: Soort;
  vacature: string;
  naam: string;
  waarden: [string, string][];
  cvNaam: string | null;
  pagina: string;
  engels: boolean;
  tijdstip: string;
  beheer: string;
}) {
  const { onderwerp, introductie } = MELDING[o.soort];
  const details = [
    o.cvNaam ? `Cv in bijlage: ${o.cvNaam}` : null,
    o.engels ? "De bezoeker gebruikte de Engelse website. Antwoord bij voorkeur in het Engels." : null,
    o.pagina ? `Ingevuld op ${o.pagina}` : null,
    `Ontvangen op ${o.tijdstip}`,
  ].filter((regel): regel is string => regel !== null);
  const antwoord = "Met Beantwoorden stuur je je reactie rechtstreeks naar de bezoeker.";
  const beheerUrl = o.beheer ? `${o.beheer.replace(/\/$/, "")}/leads` : null;
  const rijen = o.waarden.map(([label, waarde]) => `<tr>
  <th scope="row" valign="top" style="padding:12px 16px 12px 0;border-top:1px solid ${K.lijn};font-family:${TEKST};font-size:14px;line-height:1.5;color:${K.stil};width:34%;font-weight:400;text-align:left;">${escape(label)}</th>
  <td valign="top" style="padding:12px 0;border-top:1px solid ${K.lijn};font-family:${TEKST};font-size:15px;line-height:1.55;color:${K.tekst};word-break:break-word;">${
    /^https?:\/\/\S+$/.test(waarde) ? `<a href="${escape(waarde)}" style="color:${K.tekst};">${escape(waarde)}</a>` : /@/.test(waarde) && !/\s/.test(waarde) ? `<a href="mailto:${escape(waarde)}" style="color:${K.tekst};">${escape(waarde)}</a>` : alinea(waarde)
  }</td>
</tr>`).join("");
  const knop = beheerUrl
    ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:20px 0 0;"><tr><td style="background:${K.limoen};">
  <a href="${escape(beheerUrl)}" style="display:inline-block;padding:14px 22px;font-family:${TEKST};font-size:15px;font-weight:600;color:${K.canvas};text-decoration:none;">Bekijk leads in het beheer</a>
</td></tr></table>`
    : "";
  return {
    subject: [onderwerp, o.vacature, o.naam].filter(Boolean).join(" · ").replace(/[\r\n]+/g, " ").slice(0, 180),
    text: [
      "Dag team,", "", `${introductie} ${o.naam}.`, "",
      ...(o.vacature ? [`Vacature: ${o.vacature}`] : []),
      ...o.waarden.map(([label, waarde]) => `${label}:${waarde.includes("\n") ? "\n" : " "}${waarde}`),
      "", ...details, "", antwoord,
      ...(beheerUrl ? ["", `Bekijk leads in het beheer: ${beheerUrl}`] : []),
      "", "Verstuurd via specified.be",
    ].join("\n"),
    html: opbouw({
      taal: "nl",
      voorbeeld: `${introductie} ${o.naam}.`,
      kop: { sleutel: o.soort, tekst: SOORT_TITEL[o.soort], kleur: K.tekst },
      onder: o.vacature || undefined,
      inhoud: `${p("Dag team,")}${p(`${introductie} <strong style="font-weight:600;">${escape(o.naam)}</strong>.`)}
<table width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 0;border-bottom:1px solid ${K.lijn};">${rijen}</table>
${p(details.map(escape).join("<br>"), `margin:20px 0 12px;font-size:13px;color:${K.stil};`)}
${p(antwoord, `margin:0;font-size:14px;color:${K.stil};`)}${knop}`,
      voet: `Verstuurd via <a href="${MAIL_WEBSITE}" style="color:${K.stil};">specified.be</a>`,
    }),
  };
}

const BEVESTIGING = {
  nl: {
    dag: "Dag,", kop: "Goed ontvangen.", groet: "Met vriendelijke groeten,", ondertekening: "Het team van Specified",
    antwoord: "Wil je nog iets toevoegen of heb je een vraag? Antwoord gerust op deze mail.",
    adres: "Veldkant 31a, 2550 Kontich",
    formulieren: {
      contact: { onderwerp: "Bedankt voor je bericht aan Specified", tekst: "Bedankt voor je bericht. We bekijken je vraag en komen erop terug." },
      aanvraag: { onderwerp: "We hebben je aanvraag voor een consultant ontvangen", tekst: "Bedankt voor je aanvraag. We bekijken welke expertise je nodig hebt en nemen contact met je op om je project te bespreken." },
      sollicitatie: { onderwerp: "Bedankt voor je sollicitatie bij Specified", tekst: "Fijn dat je bij Specified wil werken. We bekijken je sollicitatie en laten je weten wat de volgende stap is." },
      "open-sollicitatie": { onderwerp: "Bedankt voor je open sollicitatie bij Specified", tekst: "Bedankt dat je spontaan bij ons solliciteert. We bekijken je profiel en laten je weten of er een mogelijkheid is die bij je past." },
    },
  },
  en: {
    dag: "Hello,", kop: "Well received.", groet: "Best regards,", ondertekening: "The Specified team",
    antwoord: "If you have a question or would like to add anything, feel free to reply to this email.",
    adres: "Veldkant 31a, 2550 Kontich, Belgium",
    formulieren: {
      contact: { onderwerp: "Thanks for contacting Specified", tekst: "Thanks for getting in touch. We'll look into your question and get back to you." },
      aanvraag: { onderwerp: "We've received your request for a consultant", tekst: "Thanks for sharing your request with us. We'll look at the expertise you need and get in touch to discuss your project." },
      sollicitatie: { onderwerp: "Thanks for applying to Specified", tekst: "We're glad you're interested in joining Specified. We'll review your application and let you know what comes next." },
      "open-sollicitatie": { onderwerp: "Thanks for sending Specified your open application", tekst: "Thanks for reaching out about working with us. We'll review your profile and let you know if we have an opportunity that fits." },
    },
  },
} satisfies Record<Taal, {
  dag: string; kop: string; groet: string; ondertekening: string; antwoord: string; adres: string;
  formulieren: Record<Soort, { onderwerp: string; tekst: string }>;
}>;

/** Gebruik vaste tekst omdat het formulier het adres van de ontvanger niet verifieert. */
export function formulierBevestiging(taal: Taal, soort: Soort) {
  const mail = BEVESTIGING[taal];
  const { onderwerp, tekst } = mail.formulieren[soort];
  const { dag, antwoord, groet, ondertekening, adres, kop } = mail;
  return {
    subject: onderwerp,
    text: [dag, "", tekst, "", antwoord, "", groet, ondertekening, "", "Specified NV", adres, MAIL_WEBSITE].join("\n"),
    html: opbouw({
      taal,
      voorbeeld: tekst,
      kop: { sleutel: `ontvangen-${taal}`, tekst: kop, kleur: K.limoen },
      inhoud: `${p(escape(dag))}${p(escape(tekst))}${p(escape(antwoord))}
${p(`${escape(groet)}<br><strong style="font-weight:600;">${escape(ondertekening)}</strong>`, "margin:24px 0 0;")}`,
      voet: `<strong style="color:${K.tekst};font-weight:600;">Specified NV</strong><br>${escape(adres)}<br><a href="${MAIL_WEBSITE}" style="color:${K.stil};">specified.be</a>`,
    }),
  };
}
