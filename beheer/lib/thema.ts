/**
 * Licht of donker in het beheer. Licht is de standaard (sinds 2026-11-28, de
 * rustige dashboardlook); donker is de vorige grafietlook. De keuze wordt per
 * toestel onthouden in localStorage: een voorkeur, geen tracking.
 */
export const THEMA_KEY = "specified-beheer-thema";
export type Thema = "licht" | "donker";

export const THEMA_KLEUR: Record<Thema, string> = { licht: "#f1efe6", donker: "#141416" };

/** Draait inline in <head>, vóór de eerste weergave, zodat er niets flitst. */
export const THEMA_HEAD_SCRIPT = `try{if(localStorage.getItem(${JSON.stringify(THEMA_KEY)})==="donker"){document.documentElement.dataset.thema="donker";var m=document.querySelector('meta[name="theme-color"]');if(m)m.content=${JSON.stringify(THEMA_KLEUR.donker)}}}catch(e){}`;

export function leesThema(): Thema {
  return typeof document !== "undefined" && document.documentElement.dataset.thema === "donker" ? "donker" : "licht";
}

export function zetThema(thema: Thema) {
  if (thema === "donker") document.documentElement.dataset.thema = "donker";
  else delete document.documentElement.dataset.thema;
  document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')?.setAttribute("content", THEMA_KLEUR[thema]);
  try {
    window.localStorage.setItem(THEMA_KEY, thema);
  } catch {
    /* opslag geweigerd: de keuze geldt dan voor deze pagina */
  }
}
