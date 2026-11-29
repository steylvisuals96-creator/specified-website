/**
 * Het rekenwerk van het automatisch vertalen, zonder databank of netwerk:
 * welke velden zijn veranderd, wat gaat er naar de vertaler en hoe komt het
 * antwoord terug (ook in opgemaakte tekst).
 *
 * Per veld bewaren we een vingerafdruk van de Nederlandse tekst waaruit het
 * Engels gemaakt is (`bron`). Zolang die gelijk blijft, blijven we van het
 * Engels af, ook als iemand het met de hand verbeterde.
 */
export type Knoop = { type: string; attrs?: Record<string, unknown>; content?: Knoop[]; text?: string; marks?: { type: string; attrs?: { href?: string } }[] };
export type Waarde = string | string[] | Record<string, string>[] | Knoop | null | undefined;
export type Bron = Record<string, string>;

export type Veld = {
  id: string;
  soort: "tekst" | "lijst" | "items" | "doc";
  nl: Waarde;
  /** Standaardtekst van de website; gelijk of leeg Nederlands = de Engelse standaard geldt. */
  standaard?: Waarde;
  /** Wat er nu in het Engels bewaard is. */
  en?: Waarde;
  max?: number;
  /** Bij rijen: welke onderdelen vertaald worden (de rest, zoals een linkadres, wordt overgenomen). */
  sleutels?: Record<string, number>;
  /** Het acrostichon SPECIFIED: de vertaling moet met deze letter beginnen. */
  begin?: string;
};

export type Stuk = { id: string; tekst: string; max?: number; begin?: string };
export type Vertaler = (stukken: Stuk[]) => Promise<Record<string, string>>;

/** Vaste volgorde en zonder lege waarden, zodat "hetzelfde" ook echt hetzelfde geeft. */
export function vast(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(vast).join(",")}]`;
  if (v && typeof v === "object") {
    const o = v as Record<string, unknown>;
    return `{${Object.keys(o)
      .filter((k) => o[k] !== undefined && o[k] !== null && o[k] !== "")
      .sort()
      .map((k) => `${JSON.stringify(k)}:${vast(o[k])}`)
      .join(",")}}`;
  }
  return JSON.stringify(typeof v === "string" ? v.trim() : (v ?? null));
}

export function vingerafdruk(v: unknown): string {
  let h = 0x811c9dc5;
  for (const c of vast(v)) h = Math.imul(h ^ c.codePointAt(0)!, 0x01000193) >>> 0;
  return h.toString(36);
}

export function isLeeg(v: Waarde): boolean {
  if (v === null || v === undefined) return true;
  if (typeof v === "string") return !v.trim();
  if (Array.isArray(v)) return v.length === 0;
  return !v.content?.length;
}

/** Wat moet er gebeuren: vertalen, Engels weghalen (Nederlands terug leeg of standaard) of niets. */
export function plan(velden: Veld[], bron: Bron) {
  const nodig: Veld[] = [];
  const wis: string[] = [];
  const nieuw: Bron = { ...bron };
  for (const v of velden) {
    if (isLeeg(v.nl) || (v.standaard !== undefined && vast(v.nl) === vast(v.standaard))) {
      if (nieuw[v.id] !== undefined) {
        wis.push(v.id);
        delete nieuw[v.id];
      }
      continue;
    }
    const nu = vingerafdruk(v.nl);
    if (nieuw[v.id] === nu) continue;
    // Er stond al Engels van voor het automatisch vertalen: dat is met de hand geschreven.
    if (nieuw[v.id] === undefined && !isLeeg(v.en)) nieuw[v.id] = nu;
    else nodig.push(v);
  }
  return { nodig, wis, bron: nieuw };
}

/**
 * Andersom: welke Engelse velden zijn bij het opslaan veranderd en niet leeg.
 * Het veld krijgt de Engelse tekst als bron (`nl`), zodat dezelfde
 * vertaalfunctie ook van Engels naar Nederlands werkt.
 */
export function engelsGewijzigd(oud: Veld[], nieuw: Veld[]): Veld[] {
  const geldt = (v: Veld) => (isLeeg(v.nl) ? v.standaard : v.nl);
  const vorig = new Map(oud.map((v) => [v.id, vast(geldt(v) ?? null)]));
  return nieuw.filter((v) => !isLeeg(v.nl) && vast(v.nl) !== vorig.get(v.id));
}

/* ── Amerikaans Engels ────────────────────────────────────────
   De vertaler krijgt dat als instructie, maar een klein model houdt zich er
   niet altijd aan. Daarom de gewone Britse vormen nog eens rechtzetten. */

const AMERIKAANS: [RegExp, string][] = [
  // specialise(d), organisation, optimising, ... (niet "analyses": dat is ook Amerikaans)
  [/\b(speciali|organi|optimi|recogni|prioriti|reali|minimi|maximi|utili|customi|standardi|digiti|emphasi|moderni|summari)s(e|ed|es|er|ers|ing|ation|ations|ational)\b/gi, "$1z$2"],
  [/\b(analy)s(e|ed|ing|er|ers)\b/gi, "$1z$2"],
  [/\b(col|behavi|fav|lab|neighb|hon)our(s|ed|ing|able|ite|ful)?\b/gi, "$1or$2"],
  [/\b(cent|met|fib)re(s?)\b/gi, "$1er$2"],
  [/\b(program)me(s?)\b/gi, "$1$2"],
  [/\b(model|travel)l(ed|ing|er|ers)\b/gi, "$1$2"],
];

export const amerikaans = (t: string) => AMERIKAANS.reduce((uit, [van, naar]) => uit.replace(van, naar), t);

/* ── Opgemaakte tekst ─────────────────────────────────────────
   Eén alinea of kop gaat als één zin naar de vertaler, met korte tags voor
   vet, schuin, onderstreept en links. Zo blijft de zin heel. */

const code = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const decode = (t: string) => t.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
const TAG: Record<string, string> = { bold: "b", italic: "i", underline: "u" };
const SOORT: Record<string, string> = { b: "bold", i: "italic", u: "underline" };

export function naarTags(knoop: Knoop): { tekst: string; links: string[] } {
  const links: string[] = [];
  const tekst = (knoop.content ?? [])
    .map((k) => {
      if (k.type === "hardBreak") return "<br>";
      let t = code(k.text ?? "");
      // Van achter naar voor inpakken: zo komt de volgorde van de markeringen ongewijzigd terug.
      for (const m of [...(k.marks ?? [])].reverse()) {
        if (TAG[m.type]) t = `<${TAG[m.type]}>${t}</${TAG[m.type]}>`;
        else if (m.type === "link" && m.attrs?.href) {
          let n = links.indexOf(m.attrs.href);
          if (n === -1) n = links.push(m.attrs.href) - 1;
          t = `<a${n}>${t}</a${n}>`;
        }
      }
      return t;
    })
    .join("");
  return { tekst, links };
}

export function vanTags(tekst: string, links: string[]): Knoop[] {
  const uit: Knoop[] = [];
  const open: string[] = [];
  for (const deel of tekst.split(/(<\/?(?:b|i|u|a\d+)>|<br\s*\/?>)/)) {
    if (!deel) continue;
    if (/^<br/.test(deel)) uit.push({ type: "hardBreak" });
    else if (/^<\/(b|i|u|a\d+)>$/.test(deel)) {
      const i = open.lastIndexOf(deel.slice(2, -1));
      if (i !== -1) open.splice(i, 1);
    } else if (/^<(b|i|u|a\d+)>$/.test(deel)) open.push(deel.slice(1, -1));
    else {
      const marks = [...new Set(open)].flatMap((t) => {
        if (SOORT[t]) return [{ type: SOORT[t] }];
        const href = links[Number(t.slice(1))];
        return href ? [{ type: "link", attrs: { href } }] : [];
      });
      uit.push(marks.length ? { type: "text", text: decode(deel), marks } : { type: "text", text: decode(deel) });
    }
  }
  return uit;
}

/** Alle alinea's en koppen met tekst, in volgorde. */
function tekstblokken(k: Knoop, uit: Knoop[] = []): Knoop[] {
  if ((k.type === "paragraph" || k.type === "heading") && k.content?.some((c) => c.text?.trim())) uit.push(k);
  else for (const c of k.content ?? []) tekstblokken(c, uit);
  return uit;
}

/* ── Vertalen ─────────────────────────────────────────────── */

const kort = (t: string, max?: number) => {
  const s = t.trim();
  if (!max || s.length <= max) return s;
  const deel = s.slice(0, max + 1);
  const spatie = deel.lastIndexOf(" ");
  return deel.slice(0, spatie > max * 0.6 ? spatie : max).replace(/[\s,;:.]+$/, "");
};

function stukkenVan(v: Veld): Stuk[] {
  if (v.soort === "tekst") return [{ id: v.id, tekst: String(v.nl).trim(), max: v.max, begin: v.begin }];
  if (v.soort === "lijst") return (v.nl as string[]).map((t, i) => ({ id: `${v.id}|${i}`, tekst: t, max: v.max }));
  if (v.soort === "items")
    return (v.nl as Record<string, string>[]).flatMap((rij, i) =>
      Object.entries(v.sleutels ?? {}).flatMap(([k, max]) => (rij[k]?.trim() ? [{ id: `${v.id}|${i}|${k}`, tekst: rij[k].trim(), max }] : [])),
    );
  return tekstblokken(v.nl as Knoop).map((blok, i) => ({ id: `${v.id}|${i}`, tekst: naarTags(blok).tekst }));
}

function bouw(v: Veld, antwoord: Record<string, string>): Waarde {
  const t = (id: string) => antwoord[id];
  if (v.soort === "tekst") return kort(t(v.id), v.max);
  if (v.soort === "lijst") return (v.nl as string[]).map((_, i) => kort(t(`${v.id}|${i}`), v.max));
  if (v.soort === "items")
    return (v.nl as Record<string, string>[]).map((rij, i) => ({
      ...rij,
      ...Object.fromEntries(Object.entries(v.sleutels ?? {}).flatMap(([k, max]) => (rij[k]?.trim() ? [[k, kort(t(`${v.id}|${i}|${k}`), max)]] : []))),
    }));
  const doc = structuredClone(v.nl as Knoop);
  tekstblokken(doc).forEach((blok, i) => {
    const { links } = naarTags(blok);
    blok.content = vanTags(t(`${v.id}|${i}`), links);
  });
  return doc;
}

/**
 * Vertaalt de velden. Een veld waarvan een stuk ontbreekt in het antwoord
 * blijft staan en komt de volgende keer opnieuw aan de beurt.
 */
export async function vertaalVelden(velden: Veld[], vertaler: Vertaler) {
  const stukken = velden.flatMap(stukkenVan);
  const antwoord: Record<string, string> = {};
  let groep: Stuk[] = [];
  let lengte = 0;
  const stuur = async () => {
    if (groep.length) Object.assign(antwoord, await vertaler(groep));
    groep = [];
    lengte = 0;
  };
  for (const s of stukken) {
    if (lengte + s.tekst.length > 6000 || groep.length >= 60) await stuur();
    groep.push(s);
    lengte += s.tekst.length;
  }
  await stuur();

  const waarden: Record<string, Waarde> = {};
  const klaar: Bron = {};
  for (const v of velden) {
    if (!stukkenVan(v).every((s) => antwoord[s.id]?.trim())) continue;
    klaar[v.id] = vingerafdruk(v.nl);
    // Past de letter van het acrostichon niet, dan blijft het bestaande Engels staan.
    if (v.begin && antwoord[v.id].trim()[0].toUpperCase() !== v.begin) continue;
    waarden[v.id] = bouw(v, antwoord);
  }
  return { waarden, klaar };
}
