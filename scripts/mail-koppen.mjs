// Maakt de koppen van de formuliermails als PNG in Bebas Neue (public/mail/kop-*.png).
// Mailprogramma's zoals Gmail laden geen webfonts; zonder Bebas is het geen Specified.
// Alleen vaste koppen: zo kan niemand via de site beelden met eigen tekst laten maken.
// Opnieuw maken na een tekstwijziging:  node scripts/mail-koppen.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { ImageResponse } = require("next/dist/compiled/@vercel/og/index.node.js");

const BOT = "#E9E7DD";
const LIMOEN = "#DFFD7B";
/** sleutel, tekst, kleur. Meldingen aan Specified in bot-wit (de knop is daar het limoen), bevestigingen in limoen zoals "Verstuurd." op de site. */
export const KOPPEN = [
  ["contact", "Contactformulier.", BOT],
  ["aanvraag", "Aanvraag consultant.", BOT],
  ["sollicitatie", "Sollicitatie.", BOT],
  ["open-sollicitatie", "Open sollicitatie.", BOT],
  ["ontvangen-nl", "Goed ontvangen.", LIMOEN],
  ["ontvangen-en", "Well received.", LIMOEN],
];

const font = readFileSync(new URL("./fonts/BebasNeue-Regular.ttf", import.meta.url));
const SCHAAL = 2; // scherp op retina; in de mail getoond op 520 x 60
for (const [sleutel, tekst, kleur] of KOPPEN) {
  const el = {
    type: "div",
    props: {
      style: { display: "flex", alignItems: "center", width: "100%", height: "100%", fontFamily: "Bebas", fontSize: 60 * SCHAAL, lineHeight: 1, color: kleur, textTransform: "uppercase" },
      children: tekst.toUpperCase(),
    },
  };
  const res = new ImageResponse(el, { width: 520 * SCHAAL, height: 60 * SCHAAL, fonts: [{ name: "Bebas", data: font, weight: 400, style: "normal" }] });
  writeFileSync(new URL(`../public/mail/kop-${sleutel}.png`, import.meta.url), Buffer.from(await res.arrayBuffer()));
  console.log(`kop-${sleutel}.png`);
}
