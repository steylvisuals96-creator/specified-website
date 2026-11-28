/**
 * Vaste teksten (menu, footer, formulieren, labels) die de redactie in het
 * beheer kan aanpassen. De sleutel is "ui." + het pad in lib/teksten.ts, bv.
 * "ui.menu.bedrijven". Ze staan in pagina_inhoud bij de pagina waar ze horen
 * (menu, formulieren, contact, vacatures, blog); een leeg veld = de standaard
 * uit de code.
 */
import type { Taal } from "./taal";
import { ui } from "./teksten";

export type UiOverrides = Record<string, string>;

/** De rijen van pagina_inhoud waar zulke sleutels in kunnen staan. */
export const UI_PAGINAS = ["menu", "formulieren", "contact", "vacatures", "blog"];

/** Alleen de niet-lege "ui."-sleutels van een opgeslagen of ingevuld object. */
export function uiSleutels(waarde: unknown): UiOverrides {
  const uit: UiOverrides = {};
  if (!waarde || typeof waarde !== "object") return uit;
  for (const [k, v] of Object.entries(waarde)) {
    if (k.startsWith("ui.") && typeof v === "string" && v.trim()) uit[k] = v.trim();
  }
  return uit;
}

type Boom = Record<string, unknown>;

/** De standaardtekst bij een sleutel ("" als de sleutel niet in lib/teksten.ts staat). */
export function uiStandaard(taal: Taal, sleutel: string): string {
  let n: unknown = ui(taal);
  for (const deel of sleutel.replace(/^ui\./, "").split(".")) n = (n as Boom | undefined)?.[deel];
  return typeof n === "string" ? n : "";
}

/** lib/teksten.ts met de aangepaste teksten eroverheen. Alleen bestaande tekstvelden, nooit functies. */
export function metOverrides(taal: Taal, overrides: UiOverrides): ReturnType<typeof ui> {
  const basis = ui(taal);
  const sleutels = Object.keys(overrides);
  if (!sleutels.length) return basis;
  const uit = { ...basis } as unknown as Boom;
  for (const sleutel of sleutels) {
    const delen = sleutel.slice(3).split(".");
    const laatste = delen.pop()!;
    let n: Boom | null = uit;
    for (const deel of delen) {
      const kind: unknown = Object.prototype.hasOwnProperty.call(n, deel) ? n[deel] : undefined;
      if (!kind || typeof kind !== "object") {
        n = null;
        break;
      }
      const kopie: Boom = { ...(kind as Boom) };
      n[deel] = kopie;
      n = kopie;
    }
    if (n && Object.prototype.hasOwnProperty.call(n, laatste) && typeof n[laatste] === "string") n[laatste] = overrides[sleutel];
  }
  return uit as unknown as ReturnType<typeof ui>;
}
