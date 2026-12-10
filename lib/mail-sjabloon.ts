import "server-only";
import { SOORT_TITEL, type Soort } from "./formulieren";
import type { Taal } from "./taal";

/**
 * HTML-mails in de huisstijl van Specified (DESIGN.md): olijfzwart canvas,
 * bot-witte tekst en limoen als accent. Koppen en inhoud blijven leesbaar
 * wanneer een mailprogramma afbeeldingen, webfonts of media queries blokkeert.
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
const KOP = "'Bebas Neue','Arial Narrow','Roboto Condensed',Arial,Helvetica,sans-serif";
const TEKST = "Arial,Helvetica,sans-serif";

export const escape = (t: string) =>
  t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
const alinea = (t: string) => escape(t).replace(/\r\n?|\n/g, "<br>");

type Opbouw = {
  taal: Taal;
  /** Verborgen voorbeeldtekst naast het onderwerp in de inbox. */
  voorbeeld: string;
  kop: string;
  accent?: boolean;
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
<title>${escape(o.kop)}</title>
<style>
  @media (max-width: 480px) {
    .canvas { padding: 20px 12px !important; }
    .kaart { padding: 24px 20px !important; }
    .kop { font-size: 26px !important; }
  }
</style>
</head>
<body style="margin:0;padding:0;background-color:${K.canvas};color:${K.tekst};">
<div aria-hidden="true" style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;">${escape(o.voorbeeld)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${K.canvas}">
  <tr><td class="canvas" align="center" style="padding:28px 12px;">
    <!--[if mso]><table role="presentation" width="560" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;">
      <tr><td align="left" style="padding:0 4px 20px;">
        <a href="${MAIL_WEBSITE}" style="color:${K.tekst};text-decoration:none;"><img src="${MAIL_WEBSITE}/mail/specified-logo.png" width="145" height="25" alt="Specified" style="display:block;border:0;width:145px;height:25px;font-family:${TEKST};font-size:16px;line-height:25px;font-weight:700;color:${K.tekst};"></a>
      </td></tr>
      <tr><td class="kaart" align="left" bgcolor="${K.vlak}" style="border:1px solid ${K.lijn};padding:30px 32px;">
        <h1 class="kop" style="margin:0 0 ${o.onder ? "8px" : "20px"};font-family:${KOP};font-size:34px;line-height:1.12;font-weight:700;color:${o.accent ? K.limoen : K.tekst};">${escape(o.kop.toUpperCase())}</h1>
        ${o.onder ? p(escape(o.onder), "font-weight:700;") : ""}
        ${o.inhoud}
      </td></tr>
      <tr><td align="left" style="padding:18px 4px 0;font-family:${TEKST};font-size:13px;line-height:1.6;color:${K.stil};">
        ${o.voet}
      </td></tr>
    </table>
    <!--[if mso]></td></tr></table><![endif]-->
  </td></tr>
</table>
</body>
</html>`;
}

const p = (html: string, extra = "") =>
  `<p style="margin:0 0 16px;font-family:${TEKST};font-size:16px;line-height:1.6;color:${K.tekst};overflow-wrap:anywhere;word-break:break-word;${extra}">${html}</p>`;

const MELDING = {
  contact: "Nieuw bericht via de website",
  aanvraag: "Nieuwe aanvraag voor een consultant",
  sollicitatie: "Nieuwe sollicitatie",
  "open-sollicitatie": "Nieuwe open sollicitatie",
} satisfies Record<Soort, string>;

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
  const onderwerp = MELDING[o.soort];
  const introductie = `${onderwerp} van`;
  const details = [
    o.cvNaam ? `Cv in bijlage: ${o.cvNaam}` : null,
    o.engels ? "De bezoeker gebruikte de Engelse website. Antwoord bij voorkeur in het Engels." : null,
    o.pagina ? `Ingevuld op ${o.pagina}` : null,
    `Ontvangen op ${o.tijdstip}`,
  ].filter((regel): regel is string => regel !== null);
  const antwoord = "Met Beantwoorden stuur je je reactie rechtstreeks naar de bezoeker.";
  const beheerUrl = o.beheer ? `${o.beheer.replace(/\/$/, "")}/leads` : null;
  const rijen = o.waarden.map(([label, waarde]) => {
    const url = /^https?:\/\/\S+$/i.test(waarde) ? waarde : null;
    const email = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]{2,}$/.test(waarde) ? waarde : null;
    const href = url || (email ? `mailto:${encodeURIComponent(email).replace("%40", "@")}` : null);
    const inhoud = href ? `<a href="${escape(href)}" style="color:${K.tekst};">${escape(waarde)}</a>` : alinea(waarde);
    return `<tr><td style="padding:10px 0;border-top:1px solid ${K.lijn};font-family:${TEKST};color:${K.tekst};overflow-wrap:anywhere;word-break:break-word;">
  <p style="margin:0 0 3px;font-size:13px;line-height:1.4;color:${K.stil};">${escape(label)}</p>
  <p style="margin:0;font-size:15px;line-height:1.5;">${inhoud}</p>
</td></tr>`;
  }).join("");
  const knop = beheerUrl
    ? p(`<a href="${escape(beheerUrl)}" style="color:${K.limoen};font-weight:700;text-decoration:underline;">Bekijk leads in het beheer</a>`, "margin:16px 0 0;")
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
      kop: SOORT_TITEL[o.soort],
      onder: o.vacature || undefined,
      inhoud: `${p("Dag team,")}${p(`${introductie} <strong style="font-weight:600;">${escape(o.naam)}</strong>.`)}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="table-layout:fixed;border-bottom:1px solid ${K.lijn};">${rijen}</table>
${p(details.map(escape).join("<br>"), `margin:20px 0 12px;font-size:13px;color:${K.stil};`)}
${p(antwoord, `margin:0;font-size:14px;color:${K.stil};`)}${knop}`,
      voet: `Verstuurd via <a href="${MAIL_WEBSITE}" style="color:${K.stil};">specified.be</a>`,
    }),
  };
}

const BEVESTIGING = {
  nl: {
    groet: "Met vriendelijke groeten,", ondertekening: "Het team van Specified",
    antwoord: "Wil je nog iets toevoegen? Antwoord gerust op deze mail.",
    adres: "Veldkant 31a, 2550 Kontich",
    formulieren: {
      contact: { kop: "Bericht ontvangen.", onderwerp: "Bedankt voor je bericht aan Specified", tekst: "Bedankt dat je ons hebt gecontacteerd. We lezen je bericht en komen erop terug." },
      aanvraag: { kop: "Aanvraag ontvangen.", onderwerp: "Je aanvraag voor een consultant bij Specified", tekst: "Bedankt voor je aanvraag. We nemen contact met je op om je project te bespreken en te bekijken welke expertise je nodig hebt." },
      sollicitatie: { kop: "Sollicitatie ontvangen.", onderwerp: "Bedankt voor je sollicitatie bij Specified", tekst: "Fijn dat je bij Specified wil werken. We bekijken je sollicitatie en laten je weten hoe het verder gaat." },
      "open-sollicitatie": { kop: "Open sollicitatie ontvangen.", onderwerp: "Bedankt voor je open sollicitatie bij Specified", tekst: "Bedankt dat je spontaan bij ons solliciteert. We bekijken je profiel en laten je weten of er een mogelijkheid is die bij je past." },
    },
  },
  en: {
    groet: "Best regards,", ondertekening: "The Specified team",
    antwoord: "If you'd like to add anything, just reply to this email.",
    adres: "Veldkant 31a, 2550 Kontich, Belgium",
    formulieren: {
      contact: { kop: "We got your message.", onderwerp: "Thanks for contacting Specified", tekst: "Thanks for getting in touch. We'll read your message and get back to you." },
      aanvraag: { kop: "Request received.", onderwerp: "Your request for a consultant at Specified", tekst: "Thanks for your request. We'll get in touch to discuss your project and the expertise you need." },
      sollicitatie: { kop: "Application received.", onderwerp: "Thanks for applying to Specified", tekst: "We're glad you're interested in joining Specified. We'll review your application and let you know what comes next." },
      "open-sollicitatie": { kop: "Open application received.", onderwerp: "Thanks for your open application to Specified", tekst: "Thanks for reaching out about working with us. We'll review your profile and let you know if we have an opportunity that fits." },
    },
  },
} satisfies Record<Taal, {
  groet: string; ondertekening: string; antwoord: string; adres: string;
  formulieren: Record<Soort, { kop: string; onderwerp: string; tekst: string }>;
}>;

/** Gebruik vaste tekst omdat het formulier het adres van de ontvanger niet verifieert. */
export function formulierBevestiging(taal: Taal, soort: Soort) {
  const mail = BEVESTIGING[taal];
  const { kop, onderwerp, tekst } = mail.formulieren[soort];
  const { antwoord, groet, ondertekening, adres } = mail;
  return {
    subject: onderwerp,
    text: [kop, "", tekst, "", antwoord, "", groet, ondertekening, "", "Specified NV", adres, MAIL_WEBSITE].join("\n"),
    html: opbouw({
      taal,
      voorbeeld: tekst,
      kop,
      accent: true,
      inhoud: `${p(escape(tekst))}${p(escape(antwoord))}
${p(`${escape(groet)}<br><strong style="font-weight:700;">${escape(ondertekening)}</strong>`, "margin:20px 0 0;")}`,
      voet: `<strong style="color:${K.tekst};font-weight:600;">Specified NV</strong><br>${escape(adres)}<br><a href="${MAIL_WEBSITE}" style="color:${K.stil};">specified.be</a>`,
    }),
  };
}
