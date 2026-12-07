import "server-only";

/**
 * HTML-mails in de huisstijl van Specified (DESIGN.md): olijfzwart canvas,
 * bot-witte tekst, limoen als enige accent, Bebas Neue in kapitalen voor de
 * kop en IBM Plex Sans voor de tekst. Mailprogramma's laden lang niet altijd
 * webfonts (Gmail niet), dus elke letter heeft een veilige terugval. Alles met
 * inline stijlen en tabellen, want dat is wat mailprogramma's betrouwbaar tonen.
 * Ingevulde waarden worden altijd ge-escaped.
 *
 * De kop is een afbeelding in Bebas Neue (public/mail/kop-*.png, gemaakt met
 * scripts/mail-koppen.mjs): Gmail laadt geen webfonts, en zonder Bebas is het
 * geen Specified. Worden beelden geblokkeerd, dan toont de alt-tekst de kop
 * in een smalle kapitaal.
 */

const K = {
  canvas: "#14140E",
  vlak: "#1D1E16",
  lijn: "#3A3F2A",
  tekst: "#E9E7DD",
  stil: "#A6A496",
  limoen: "#DFFD7B",
};
const KOP = "'Bebas Neue','Arial Narrow','Helvetica Neue Condensed',Impact,sans-serif";
const TEKST = "'IBM Plex Sans','Helvetica Neue',Helvetica,Arial,sans-serif";

export const escape = (t: string) =>
  t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
const alinea = (t: string) => escape(t).replace(/\r?\n/g, "<br>");

type Opbouw = {
  taal: "nl" | "en";
  /** Verborgen voorbeeldtekst naast het onderwerp in de inbox. */
  voorbeeld: string;
  /** Kop: sleutel van het beeld in public/mail (kop-<sleutel>.png) en de tekst ervan. */
  kop: { sleutel: string; tekst: string; kleur: string };
  /** Optionele regel onder de kop, bv. de vacature. */
  onder?: string;
  inhoud: string;
  /** Basisadres van de website, voor het logo en de link onderaan. */
  site: string;
  voet: string;
};

function opbouw(o: Opbouw): string {
  const site = o.site.replace(/\/$/, "");
  return `<!DOCTYPE html>
<html lang="${o.taal}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="dark">
<meta name="supported-color-schemes" content="dark">
<title>${escape(o.kop.tekst)}</title>
<link href="https://fonts.googleapis.com/css2?family=Bebas+Neue&family=IBM+Plex+Sans:wght@400;600&display=swap" rel="stylesheet">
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
        <a href="${escape(site)}" style="text-decoration:none;"><img src="${escape(site)}/mail/specified-logo.png" width="145" height="25" alt="Specified" style="display:block;border:0;width:145px;height:auto;"></a>
      </td></tr>
      <tr><td class="rand" style="background:${K.vlak};border:1px solid ${K.lijn};padding:40px 40px 36px;">
        <h1 style="margin:0 0 ${o.onder ? "10px" : "24px"};padding:0;font-size:0;line-height:0;"><img src="${escape(site)}/mail/kop-${escape(o.kop.sleutel)}.png" width="520" height="60" alt="${escape(o.kop.tekst.toUpperCase())}" style="display:block;border:0;width:100%;max-width:520px;height:auto;font-family:${KOP};font-size:40px;line-height:1.1;font-weight:400;color:${o.kop.kleur};"></h1>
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

/** Melding aan Specified: wat er binnenkwam, met de velden als rustige tabel. */
export function meldingHtml(o: {
  /** Formulier: contact, aanvraag, sollicitatie of open-sollicitatie. */
  soort: string;
  titel: string;
  vacature: string;
  naam: string;
  waarden: [string, string][];
  cvNaam: string | null;
  pagina: string;
  engels: boolean;
  tijdstip: string;
  site: string;
  beheer: string;
}): string {
  const rijen = o.waarden
    .map(
      ([label, waarde]) => `<tr>
  <td valign="top" style="padding:12px 16px 12px 0;border-top:1px solid ${K.lijn};font-family:${TEKST};font-size:14px;line-height:1.5;color:${K.stil};width:34%;">${escape(label)}</td>
  <td valign="top" style="padding:12px 0;border-top:1px solid ${K.lijn};font-family:${TEKST};font-size:15px;line-height:1.55;color:${K.tekst};word-break:break-word;">${
    /^https?:\/\/\S+$/.test(waarde) ? `<a href="${escape(waarde)}" style="color:${K.tekst};">${escape(waarde)}</a>` : /@/.test(waarde) && !/\s/.test(waarde) ? `<a href="mailto:${escape(waarde)}" style="color:${K.tekst};">${escape(waarde)}</a>` : alinea(waarde)
  }</td>
</tr>`,
    )
    .join("");
  const extra = [
    o.cvNaam ? `Cv in bijlage: ${escape(o.cvNaam)}` : null,
    o.engels ? "De bezoeker gebruikte de Engelse site: antwoord liefst in het Engels." : null,
    o.pagina ? `Verstuurd vanaf ${escape(o.pagina)}` : null,
    escape(o.tijdstip),
  ].filter(Boolean);
  const knop = o.beheer
    ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:28px 0 0;"><tr><td style="background:${K.limoen};">
  <a href="${escape(o.beheer.replace(/\/$/, ""))}/leads" style="display:inline-block;padding:14px 22px;font-family:${TEKST};font-size:15px;font-weight:600;color:${K.canvas};text-decoration:none;">Open bij Leads in het beheer</a>
</td></tr></table>`
    : "";
  return opbouw({
    taal: "nl",
    voorbeeld: `${o.titel} van ${o.naam}`,
    kop: { sleutel: o.soort, tekst: o.titel, kleur: K.tekst },
    onder: o.vacature || undefined,
    site: o.site,
    inhoud: `${p(`Nieuw via de website, van <strong style="font-weight:600;">${escape(o.naam)}</strong>. Antwoorden op deze mail gaat rechtstreeks naar de afzender.`)}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 0;border-bottom:1px solid ${K.lijn};">${rijen}</table>
${p(extra.join("<br>"), `margin:20px 0 0;font-size:13px;color:${K.stil};`)}
${knop}`,
    voet: "Automatische melding van het formulier op specified.be.",
  });
}

/** Bevestiging aan de bezoeker: alleen vaste tekst, in zijn taal. */
export function bevestigingHtml(o: {
  taal: "nl" | "en";
  /** Tekst van de kop; het beeld is kop-ontvangen-<taal>.png. */
  kop: string;
  dag: string;
  bedankt: string;
  automatisch: string;
  adres: string;
  site: string;
}): string {
  const domein = o.site.replace(/^https?:\/\//, "").replace(/\/$/, "");
  return opbouw({
    taal: o.taal,
    voorbeeld: o.bedankt,
    kop: { sleutel: `ontvangen-${o.taal}`, tekst: o.kop, kleur: K.limoen },
    site: o.site,
    inhoud: `${p(escape(o.dag))}${p(alinea(o.bedankt))}
<p style="margin:28px 0 0;padding-top:20px;border-top:1px solid ${K.lijn};font-family:${TEKST};font-size:14px;line-height:1.6;color:${K.stil};">${escape(o.automatisch)}</p>`,
    voet: `<strong style="color:${K.tekst};font-weight:600;">Specified NV</strong><br>${escape(o.adres)}<br><a href="${escape(o.site)}" style="color:${K.stil};">${escape(domein)}</a>`,
  });
}
