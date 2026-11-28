export const STATUS = { open: "Open", bezig: "In uitvoering", nakijken: "Klaar om na te kijken", afgerond: "Afgerond" } as const;
export const PRIORITEIT = { laag: "Laag", normaal: "Normaal", hoog: "Hoog" } as const;
export const APPARAAT = { alle: "Alle toestellen", desktop: "Desktop", tablet: "Tablet", mobiel: "Mobiel" } as const;
export const isKeuze = <T extends object>(lijst: T, waarde: string): waarde is Extract<keyof T, string> => Object.hasOwn(lijst, waarde);

/** Alleen een pad op de eigen website. Geen externe links of protocollen. */
export function revisiePad(invoer: string): string | null {
  if (invoer.length > 600 || !invoer.startsWith("/") || invoer.startsWith("//") || /[\\\s\u0000-\u001f\u007f]/.test(invoer)) return null;
  try {
    const url = new URL(invoer, "https://specified.be");
    if (url.origin !== "https://specified.be") return null;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch { return null; }
}

export function revisieInvoer(fd: FormData) {
  const lees = (sleutel: string) => typeof fd.get(sleutel) === "string" ? (fd.get(sleutel) as string).trim() : "";
  const titel = lees("titel");
  const beschrijving = lees("beschrijving");
  const pagina = revisiePad(lees("pagina"));
  const prioriteit = lees("prioriteit");
  const apparaat = lees("apparaat");
  const velden: Record<string, string> = {};
  if (!titel || titel.length > 160) velden.titel = "Vul een titel van maximaal 160 tekens in.";
  if (!beschrijving || beschrijving.length > 6000) velden.beschrijving = "Beschrijf de correctie in maximaal 6.000 tekens.";
  if (!pagina) velden.pagina = "Gebruik een paginapad zoals /voor-bedrijven of /en/for-companies, eventueel met #sectie.";
  if (!isKeuze(PRIORITEIT, prioriteit)) velden.prioriteit = "Kies een prioriteit.";
  if (!isKeuze(APPARAAT, apparaat)) velden.apparaat = "Kies een toestel.";
  return { rij: { titel, beschrijving, pagina: pagina ?? "/", prioriteit, apparaat }, velden };
}

export const revisieDatum = (datum: string) => new Date(datum).toLocaleString("nl-BE", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Brussels" });

/** Breedtes van het websitevoorbeeld; het toestel volgt uit de gekozen breedte. */
export const BREEDTES = [
  { naam: "Desktop", px: 1440, apparaat: "desktop" },
  { naam: "Tablet", px: 820, apparaat: "tablet" },
  { naam: "Mobiel", px: 390, apparaat: "mobiel" },
] as const;
export const apparaatVoor = (breedte: number) => breedte <= 600 ? "mobiel" : breedte <= 1100 ? "tablet" : "desktop";

export type RevisiePunt = { breedte: number; punt_x: number; punt_y: number; anker: string | null; anker_x: number | null; anker_y: number | null; doel_tekst: string | null };

/**
 * De plek die iemand op de website aanklikte. Komt van de website in het frame
 * (via postMessage) en daarna uit een formulier: alles opnieuw controleren.
 */
export function revisiePunt(fd: FormData): RevisiePunt | null {
  const getal = (sleutel: string, min: number, max: number) => {
    const v = fd.get(sleutel);
    if (typeof v !== "string" || !v.trim()) return null;
    const n = Number(v);
    return Number.isFinite(n) && n >= min && n <= max ? n : null;
  };
  const breedte = getal("breedte", 280, 3000);
  const punt_x = getal("punt_x", 0, 100);
  const punt_y = getal("punt_y", 0, 200000);
  if (breedte === null || punt_x === null || punt_y === null) return null;
  const anker = typeof fd.get("anker") === "string" ? (fd.get("anker") as string).trim() : "";
  const anker_x = getal("anker_x", 0, 1);
  const anker_y = getal("anker_y", 0, 1);
  const metAnker = anker && anker.length <= 300 && anker_x !== null && anker_y !== null;
  const doel = typeof fd.get("doel_tekst") === "string" ? (fd.get("doel_tekst") as string).replace(/\s+/g, " ").trim().slice(0, 300) : "";
  return { breedte: Math.round(breedte), punt_x, punt_y, anker: metAnker ? anker : null, anker_x: metAnker ? anker_x : null, anker_y: metAnker ? anker_y : null, doel_tekst: doel || null };
}

/** Een opmerking op de website heeft geen apart titelveld: de eerste regel wordt de titel. */
export function titelUit(beschrijving: string): string {
  const regel = beschrijving.split("\n").find((r) => r.trim())?.trim() ?? "";
  return regel.length > 90 ? `${regel.slice(0, 89).trimEnd()}…` : regel;
}

/** Pad zonder #sectie en zonder slash op het einde, om opmerkingen per pagina te groeperen. */
export function paginaSleutel(pad: string): string {
  const [pagina, zoek = ""] = pad.split("#")[0].split("?");
  const params = new URLSearchParams(zoek);
  params.delete("v"); // cachebreker van het websitevoorbeeld
  const rest = params.toString();
  return `${pagina.replace(/(.)\/+$/, "$1") || "/"}${rest ? `?${rest}` : ""}`;
}
