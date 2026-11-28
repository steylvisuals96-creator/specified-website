/**
 * Revisietabblad: de website op ware grootte in een eigen tabblad, geopend vanuit
 * het beheer (Revisies > Opmerking op de website > Openen in nieuw tabblad).
 *
 * - Onderaan een balk: kiezen tussen "Opmerking plaatsen" en "Bladeren", en
 *   opslaan of verwerpen van de opmerkingen die nog niet bewaard zijn.
 * - Een klik op de site opent een vakje bij die plek. "Toevoegen" zet de opmerking
 *   klaar als speld; pas "Opslaan" in de balk bewaart ze in het beheer.
 * - Klaargezette opmerkingen blijven bewaard in dit tabblad (sessionStorage), ook
 *   als je naar een andere pagina gaat of herlaadt.
 *
 * De website heeft geen login en schrijft niets: het beheer-tabblad dat dit tabblad
 * opende (window.opener) bewaart de opmerkingen als de ingelogde gebruiker.
 * Alle tekst van gebruikers gaat via textContent, nooit innerHTML.
 *
 * Protocol (beheer/components/RevisieWebsite.tsx), altijd met venster: true:
 *   website -> beheer  { hallo: true, pad }       bij openen, elke paar seconden en bij een nieuwe pagina
 *   beheer -> website  { naam, pins }             antwoord: de opmerkingen van die pagina
 *   website -> beheer  { opslaan: [...] }
 *   beheer -> website  { resultaat: { opgeslagen: [sleutels], fout } }
 */

import { STIJL, UI, getal, huidigPad, plekVan, puntOp, tekst, elementOp, type Punt } from "./revisie-overlay";

type Opmerking = { id: string; nr: string; titel: string; beschrijving: string; auteur: string; status: string; anker: string | null; anker_x: number | null; anker_y: number | null; punt_x: number | null; punt_y: number | null };
type Concept = { sleutel: string; pad: string; punt: Punt; beschrijving: string; prioriteit: Prioriteit };
type Prioriteit = "laag" | "normaal" | "hoog";
type Vak = { soort: "nieuw"; pad: string; punt: Punt } | { soort: "concept"; sleutel: string } | { soort: "pin"; id: string };

const OPSLAG = "specified-revisie-concepten";
const PRIORITEITEN: [Prioriteit, string][] = [["laag", "Laag"], ["normaal", "Normaal"], ["hoog", "Hoog"]];
const STATUS: Record<string, string> = { open: "Open", bezig: "In uitvoering", nakijken: "Klaar om na te kijken", afgerond: "Afgerond" };

function leesOpmerkingen(v: unknown): Opmerking[] {
  if (!Array.isArray(v)) return [];
  return v.slice(0, 300).flatMap((x): Opmerking[] => {
    if (!x || typeof x !== "object") return [];
    const o = x as Record<string, unknown>;
    const id = tekst(o.id, 64);
    if (!id) return [];
    return [{
      id,
      nr: tekst(o.nr, 4) ?? "",
      titel: tekst(o.titel, 200) ?? "",
      beschrijving: tekst(o.beschrijving, 6000) ?? "",
      auteur: tekst(o.auteur, 120) ?? "",
      status: tekst(o.status, 20) ?? "open",
      anker: tekst(o.anker, 300),
      anker_x: getal(o.anker_x, 0, 1),
      anker_y: getal(o.anker_y, 0, 1),
      punt_x: getal(o.punt_x, 0, 100),
      punt_y: getal(o.punt_y, 0, 200000),
    }];
  });
}

function leesConcepten(): Concept[] {
  try {
    const v = JSON.parse(sessionStorage.getItem(OPSLAG) ?? "[]");
    if (!Array.isArray(v)) return [];
    return v.slice(0, 50).filter((c): c is Concept =>
      !!c && typeof c.sleutel === "string" && typeof c.pad === "string" && c.pad.startsWith("/") && typeof c.beschrijving === "string" &&
      ["laag", "normaal", "hoog"].includes(c.prioriteit) && !!c.punt && typeof c.punt.punt_x === "number" && typeof c.punt.punt_y === "number" && typeof c.punt.breedte === "number",
    );
  } catch {
    return [];
  }
}

const VENSTER_STIJL = `
.rv-pin[data-concept]{background:#fff;border-style:dashed}
.rv-balk{position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:2147483001;display:flex;flex-wrap:wrap;align-items:center;gap:8px;max-width:calc(100vw - 16px);box-sizing:border-box;padding:8px;background:rgba(30,30,33,.96);color:#f3f1ea;border:1px solid rgba(223,253,123,.45);border-radius:12px;box-shadow:0 12px 40px rgba(0,0,0,.45);font:500 13.5px/1.3 var(--font-sans,system-ui),sans-serif;-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px)}
.rv-balk[data-open]{border-color:#dffd7b;box-shadow:0 0 0 3px rgba(223,253,123,.25),0 12px 40px rgba(0,0,0,.45)}
.rv-groep{display:flex;gap:2px;padding:2px;border-radius:8px;background:rgba(255,255,255,.07)}
.rv-k{all:unset;box-sizing:border-box;cursor:pointer!important;min-height:34px;padding:0 12px;border-radius:7px;display:inline-flex;align-items:center;justify-content:center;font:600 13px/1 var(--font-sans,system-ui),sans-serif;color:#f3f1ea;white-space:nowrap}
.rv-k:hover{background:rgba(255,255,255,.08)}
.rv-k:focus-visible{outline:2px solid #dffd7b;outline-offset:2px}
.rv-k[aria-pressed="true"]{background:#dffd7b;color:#1e1e21}
.rv-k[data-hoofd]{background:#dffd7b;color:#1e1e21}
.rv-k[data-hoofd]:hover{background:#ecff9e}
.rv-k[data-rand]{border:1px solid rgba(243,241,234,.3)}
.rv-k:disabled{opacity:.4;cursor:default!important}
.rv-status{padding:0 6px;min-width:0;color:rgba(243,241,234,.85)}
.rv-status[data-let-op]{color:#ffb4a8}
.rv-pop{position:fixed;z-index:2147483002;width:min(330px,calc(100vw - 16px));box-sizing:border-box;padding:14px;background:#1e1e21;color:#f3f1ea;border:1px solid rgba(223,253,123,.5);border-radius:10px;box-shadow:0 16px 48px rgba(0,0,0,.5);font:400 14px/1.45 var(--font-sans,system-ui),sans-serif}
.rv-pop p{margin:0 0 10px}
.rv-pop .rv-citaat{border-left:2px solid #dffd7b;padding-left:10px;color:rgba(243,241,234,.7);font-size:13px;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.rv-pop .rv-kop{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;font-weight:600}
.rv-pop .rv-stil{color:rgba(243,241,234,.65);font-size:12.5px}
.rv-pop .rv-tekst{white-space:pre-wrap;overflow-wrap:anywhere;max-height:220px;overflow:auto}
.rv-pop label{display:block;font-size:12.5px;font-weight:600;margin:0 0 5px}
.rv-pop textarea,.rv-pop select{display:block;width:100%;box-sizing:border-box;margin:0 0 10px;padding:9px 10px;background:#2a2a2e;color:#f3f1ea;border:1px solid rgba(243,241,234,.25);border-radius:7px;font:400 14px/1.4 var(--font-sans,system-ui),sans-serif;cursor:auto!important}
.rv-pop select{cursor:pointer!important}
.rv-pop textarea{min-height:96px;resize:vertical}
.rv-pop textarea:focus,.rv-pop select:focus{outline:2px solid #dffd7b;outline-offset:1px}
.rv-pop .rv-knoppen{display:flex;flex-wrap:wrap;gap:6px}
.rv-pop a{color:#dffd7b;cursor:pointer!important}
html.rv-opmerken .rv-balk,html.rv-opmerken .rv-balk *,html.rv-opmerken .rv-pop,html.rv-opmerken .rv-pop *{cursor:default!important}
html.rv-opmerken .rv-k,html.rv-opmerken .rv-pop a,html.rv-opmerken .rv-pop select{cursor:pointer!important}
html.rv-opmerken .rv-k:disabled{cursor:default!important}
html.rv-opmerken .rv-pop textarea{cursor:text!important}
`;

export function startVenster(origin: string, beheer: Window) {
  const stuur = (data: Record<string, unknown>) => {
    if (!beheer.closed) beheer.postMessage({ type: "specified-revisie", venster: true, ...data }, origin);
  };
  let modus: "opmerken" | "bladeren" = "opmerken";
  let opmerkingen: Opmerking[] = [];
  let concepten = leesConcepten();
  let vak: Vak | null = null;
  let naam = "";
  let laatsteAntwoord = 0;
  let bezig = false;
  let melding: { tekst: string; letOp: boolean; tot: number } | null = null;
  let pad = huidigPad();

  const bewaar = () => {
    try {
      sessionStorage.setItem(OPSLAG, JSON.stringify(concepten));
    } catch {
      /* privémodus zonder opslag: dan alleen in het geheugen */
    }
  };
  const maak = <K extends keyof HTMLElementTagNameMap>(tag: K, klasse?: string, inhoud?: string) => {
    const el = document.createElement(tag);
    el.setAttribute(UI, "");
    if (klasse) el.className = klasse;
    if (inhoud !== undefined) el.textContent = inhoud;
    return el;
  };
  const knop = (inhoud: string, opties: { hoofd?: boolean; rand?: boolean } = {}) => {
    const k = maak("button", "rv-k", inhoud);
    k.type = "button";
    if (opties.hoofd) k.dataset.hoofd = "";
    if (opties.rand) k.dataset.rand = "";
    return k;
  };

  // Opbouw
  const stijl = maak("style");
  stijl.textContent = STIJL + VENSTER_STIJL;
  document.head.append(stijl);
  const laag = maak("div", "rv-laag");
  const kader = maak("div", "rv-kader");
  kader.setAttribute("aria-hidden", "true");
  const balk = maak("div", "rv-balk");
  balk.setAttribute("role", "region");
  balk.setAttribute("aria-label", "Revisies");
  const groep = maak("div", "rv-groep");
  groep.setAttribute("role", "group");
  groep.setAttribute("aria-label", "Wat doet een klik op de website?");
  const kOpmerken = knop("Opmerking plaatsen");
  const kBladeren = knop("Bladeren");
  groep.append(kOpmerken, kBladeren);
  const status = maak("span", "rv-status");
  status.setAttribute("aria-live", "polite");
  const kVerwerpen = knop("Verwerpen", { rand: true });
  const kOpslaan = knop("Opslaan", { hoofd: true });
  const kSluiten = knop("Sluiten", { rand: true });
  balk.append(groep, status, kVerwerpen, kOpslaan, kSluiten);
  const pop = maak("div", "rv-pop");
  pop.hidden = true;
  document.body.append(kader, laag, pop, balk);

  const verbonden = () => !beheer.closed && Date.now() - laatsteAntwoord < 8000;
  const hier = () => concepten.filter((c) => c.pad === pad);

  // Spelden: bewaarde opmerkingen van deze pagina, daarna de klaargezette.
  const knoppen = new Map<string, HTMLButtonElement>();
  const speld = (sleutel: string) => {
    let k = knoppen.get(sleutel);
    if (!k) {
      k = maak("button", "rv-pin");
      k.type = "button";
      k.dataset.id = sleutel;
      laag.append(k);
      knoppen.set(sleutel, k);
    }
    return k;
  };
  const zet = (k: HTMLElement, pos: { x: number; y: number } | null) => {
    k.style.display = pos ? "" : "none";
    if (pos) {
      k.style.left = `${Math.round(pos.x)}px`;
      k.style.top = `${Math.round(pos.y)}px`;
    }
  };
  const tekenSpelden = () => {
    const gebruikt = new Set<string>();
    for (const o of opmerkingen) {
      const k = speld(`o:${o.id}`);
      gebruikt.add(`o:${o.id}`);
      k.textContent = o.nr;
      k.setAttribute("aria-label", `Opmerking ${o.nr}: ${o.titel}`);
      k.toggleAttribute("data-actief", vak?.soort === "pin" && vak.id === o.id);
      k.removeAttribute("data-concept");
      zet(k, plekVan(o));
    }
    const hoogste = opmerkingen.reduce((m, o) => Math.max(m, Number(o.nr) || 0), 0);
    hier().forEach((c, i) => {
      const k = speld(`c:${c.sleutel}`);
      gebruikt.add(`c:${c.sleutel}`);
      k.textContent = String(hoogste + i + 1);
      k.setAttribute("aria-label", `Niet opgeslagen opmerking ${hoogste + i + 1}`);
      k.dataset.concept = "";
      k.toggleAttribute("data-actief", vak?.soort === "concept" && vak.sleutel === c.sleutel);
      zet(k, plekVan(c.punt));
    });
    if (vak?.soort === "nieuw") {
      const k = speld("nieuw");
      gebruikt.add("nieuw");
      k.textContent = "+";
      k.setAttribute("aria-label", "Nieuwe opmerking");
      k.dataset.nieuw = "";
      zet(k, plekVan(vak.punt));
    }
    for (const [s, k] of knoppen) {
      if (gebruikt.has(s)) continue;
      k.remove();
      knoppen.delete(s);
    }
  };

  // De balk onderaan.
  const tekenBalk = () => {
    kOpmerken.setAttribute("aria-pressed", String(modus === "opmerken"));
    kBladeren.setAttribute("aria-pressed", String(modus === "bladeren"));
    const n = concepten.length;
    const opPagina = hier().length;
    let t: string;
    let letOp = false;
    if (melding && melding.tot > Date.now()) {
      t = melding.tekst;
      letOp = melding.letOp;
    } else if (bezig) t = "Opslaan…";
    else if (!verbonden() && n) {
      t = `${n} niet opgeslagen. Het beheer is niet bereikbaar: open daar Revisies > Opmerking op de website om op te slaan.`;
      letOp = true;
    } else if (!verbonden()) {
      t = "Niet verbonden met het beheer. Open daar Revisies > Opmerking op de website.";
      letOp = true;
    } else if (n) t = `${n} ${n === 1 ? "opmerking" : "opmerkingen"} niet opgeslagen${n !== opPagina ? ` (${opPagina} op deze pagina)` : ""}`;
    else t = modus === "opmerken" ? `Klik op wat er moet veranderen${naam ? `, ${naam}` : ""}.` : "Klik door naar een andere pagina.";
    if (status.textContent !== t) status.textContent = t;
    status.toggleAttribute("data-let-op", letOp);
    balk.toggleAttribute("data-open", n > 0);
    kVerwerpen.hidden = n === 0;
    kOpslaan.disabled = n === 0 || bezig || !verbonden();
    kOpslaan.textContent = n > 1 ? `${n} opslaan` : "Opslaan";
  };

  // Het vakje bij een speld.
  let vakSleutel = "";
  const sluitVak = () => {
    vak = null;
    vakSleutel = "";
    pop.hidden = true;
    pop.replaceChildren();
    plan();
  };
  const bouwFormulier = (punt: Punt, beginTekst: string, prioriteit: Prioriteit, bestaand: boolean) => {
    pop.replaceChildren();
    const form = maak("form");
    form.noValidate = true;
    const kop = maak("p", "rv-kop", bestaand ? "Opmerking aanpassen" : "Nieuwe opmerking");
    form.append(kop);
    if (punt.doel_tekst) form.append(maak("p", "rv-citaat", `“${punt.doel_tekst}”`));
    const lab = maak("label", undefined, "Wat moet hier veranderen?");
    const veld = maak("textarea");
    veld.id = lab.htmlFor = "rv-opmerking";
    veld.maxLength = 6000;
    veld.rows = 4;
    veld.value = beginTekst;
    veld.placeholder = "Bijvoorbeeld: deze knop is op mobiel te klein.";
    const labP = maak("label", undefined, "Prioriteit");
    const keuze = maak("select");
    keuze.id = labP.htmlFor = "rv-prioriteit";
    for (const [w, l] of PRIORITEITEN) {
      const o = maak("option", undefined, l);
      o.value = w;
      keuze.append(o);
    }
    keuze.value = prioriteit;
    const rij = maak("div", "rv-knoppen");
    const kToevoegen = knop(bestaand ? "Bijwerken" : "Toevoegen", { hoofd: true });
    kToevoegen.type = "submit";
    const kWeg = knop(bestaand ? "Verwijderen" : "Annuleren", { rand: true });
    rij.append(kToevoegen, kWeg);
    const uitleg = maak("p", "rv-stil", "Bewaar je opmerkingen met Opslaan in de balk onderaan.");
    uitleg.style.margin = "10px 0 0";
    form.append(lab, veld, labP, keuze, rij, uitleg);
    pop.append(form);
    const klaar = () => {
      const t = veld.value.replace(/\r\n/g, "\n").trim();
      if (!t) {
        veld.focus();
        veld.setAttribute("aria-invalid", "true");
        return;
      }
      if (vak?.soort === "concept") {
        const v = vak;
        concepten = concepten.map((c) => (c.sleutel === v.sleutel ? { ...c, beschrijving: t, prioriteit: keuze.value as Prioriteit } : c));
      } else if (vak?.soort === "nieuw") {
        concepten = [...concepten, { sleutel: crypto.randomUUID(), pad: vak.pad, punt: vak.punt, beschrijving: t, prioriteit: keuze.value as Prioriteit }].slice(-50);
      }
      bewaar();
      sluitVak();
      tekenBalk();
    };
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      klaar();
    });
    veld.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        klaar();
      }
    });
    kWeg.addEventListener("click", () => {
      if (vak?.soort === "concept") {
        const v = vak;
        concepten = concepten.filter((c) => c.sleutel !== v.sleutel);
        bewaar();
      }
      sluitVak();
      tekenBalk();
    });
    pop.hidden = false;
    // Meteen, niet een frame later: wie direct na de klik typt, mag geen letters verliezen.
    veld.focus({ preventScroll: true });
  };
  const bouwOpmerking = (o: Opmerking) => {
    pop.replaceChildren();
    const kop = maak("div", "rv-kop");
    kop.append(maak("span", undefined, `Opmerking ${o.nr}`), maak("span", "rv-stil", STATUS[o.status] ?? o.status));
    const link = maak("a", undefined, "Reageren of opvolgen in het beheer");
    link.href = `${origin}/revisies/${encodeURIComponent(o.id)}`;
    link.target = "_blank";
    link.rel = "noopener";
    const sluit = knop("Sluiten", { rand: true });
    sluit.addEventListener("click", sluitVak);
    const rij = maak("div", "rv-knoppen");
    rij.style.alignItems = "center";
    rij.style.justifyContent = "space-between";
    rij.append(link, sluit);
    const tekstBlok = maak("p", "rv-tekst", o.beschrijving);
    pop.append(kop, maak("p", "rv-stil", o.auteur), tekstBlok, rij);
    pop.hidden = false;
  };
  const openVak = (nieuw: Vak) => {
    const sleutel = nieuw.soort === "nieuw" ? "nieuw" : nieuw.soort === "concept" ? `c:${nieuw.sleutel}` : `o:${nieuw.id}`;
    // Opnieuw klikken terwijl een nieuwe opmerking openstaat: de plek verschuift, de tekst blijft.
    if (nieuw.soort === "nieuw" && vak?.soort === "nieuw") {
      vak = nieuw;
      plan();
      return;
    }
    vak = nieuw;
    vakSleutel = sleutel;
    if (nieuw.soort === "nieuw") bouwFormulier(nieuw.punt, "", "normaal", false);
    else if (nieuw.soort === "concept") {
      const c = concepten.find((x) => x.sleutel === nieuw.sleutel);
      if (!c) return sluitVak();
      bouwFormulier(c.punt, c.beschrijving, c.prioriteit, true);
    } else {
      const o = opmerkingen.find((x) => x.id === nieuw.id);
      if (!o) return sluitVak();
      bouwOpmerking(o);
    }
    plan();
  };
  const plaatsVak = () => {
    if (!vak || pop.hidden) return;
    const k = knoppen.get(vakSleutel);
    if (!k || k.style.display === "none") return;
    const r = k.getBoundingClientRect();
    const b = pop.offsetWidth;
    const h = pop.offsetHeight;
    let x = r.right + 8;
    if (x + b > innerWidth - 8) x = Math.max(8, r.left - b - 8);
    let y = r.top;
    const onder = innerHeight - balk.offsetHeight - 32;
    if (y + h > onder) y = Math.max(8, onder - h);
    pop.style.left = `${Math.round(x)}px`;
    pop.style.top = `${Math.round(y)}px`;
  };

  let muis: { x: number; y: number } | null = null;
  const tekenKader = () => {
    const el = modus === "opmerken" && muis ? elementOp(muis.x, muis.y) : null;
    if (!el) return void (kader.style.opacity = "0");
    const r = el.getBoundingClientRect();
    Object.assign(kader.style, { left: `${r.left - 4}px`, top: `${r.top - 3}px`, width: `${r.width + 8}px`, height: `${r.height + 6}px`, opacity: "1" });
  };

  let raf = 0;
  const plan = () => {
    if (!raf)
      raf = requestAnimationFrame(() => {
        raf = 0;
        tekenSpelden();
        tekenKader();
        plaatsVak();
      });
  };

  // Klikken: onze eigen knoppen werken altijd; de rest van de site alleen bij bladeren.
  const vanOns = (e: Event) => e.target instanceof Element && !!e.target.closest(`[${UI}]`);
  const blokkeer = (e: Event) => {
    if (modus !== "opmerken" || vanOns(e)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
  };
  const klik = (e: MouseEvent) => {
    const doel = e.target instanceof Element ? e.target.closest<HTMLElement>(".rv-pin") : null;
    if (doel?.dataset.id) {
      e.preventDefault();
      e.stopImmediatePropagation();
      const id = doel.dataset.id;
      if (id.startsWith("o:")) openVak({ soort: "pin", id: id.slice(2) });
      else if (id.startsWith("c:")) openVak({ soort: "concept", sleutel: id.slice(2) });
      return;
    }
    if (vanOns(e) || modus !== "opmerken") return;
    e.preventDefault();
    e.stopImmediatePropagation();
    openVak({ soort: "nieuw", pad, punt: puntOp(e.clientX, e.clientY) });
  };
  const toets = (e: KeyboardEvent) => {
    if (e.key === "Escape" && vak) {
      e.stopImmediatePropagation();
      sluitVak();
    }
  };
  const beweeg = (e: MouseEvent) => {
    muis = vanOns(e) ? null : { x: e.clientX, y: e.clientY };
    plan();
  };
  const weg = () => {
    muis = null;
    plan();
  };
  // Niet opgeslagen opmerkingen: waarschuwen voor het tabblad sluit.
  const voorVertrek = (e: BeforeUnloadEvent) => {
    if (!concepten.length) return;
    e.preventDefault();
  };

  const zetModus = (m: "opmerken" | "bladeren") => {
    modus = m;
    document.documentElement.classList.toggle("rv-opmerken", m === "opmerken");
    if (m === "bladeren") muis = null;
    tekenBalk();
    plan();
  };
  kOpmerken.addEventListener("click", () => zetModus("opmerken"));
  kBladeren.addEventListener("click", () => zetModus("bladeren"));
  kVerwerpen.addEventListener("click", () => {
    const n = concepten.length;
    if (!n || !confirm(`${n} niet opgeslagen ${n === 1 ? "opmerking" : "opmerkingen"} verwerpen?`)) return;
    concepten = [];
    bewaar();
    if (vak?.soort === "concept") sluitVak();
    tekenBalk();
    plan();
  });
  let wachtOpAntwoord = 0;
  kOpslaan.addEventListener("click", () => {
    if (!concepten.length || bezig || !verbonden()) return;
    bezig = true;
    melding = null;
    stuur({
      opslaan: concepten.map((c) => ({ sleutel: c.sleutel, pagina: c.pad, beschrijving: c.beschrijving, prioriteit: c.prioriteit, ...c.punt })),
    });
    clearTimeout(wachtOpAntwoord);
    wachtOpAntwoord = window.setTimeout(() => {
      if (!bezig) return;
      bezig = false;
      melding = { tekst: "Geen antwoord van het beheer. Je opmerkingen staan nog klaar; probeer opnieuw.", letOp: true, tot: Date.now() + 6000 };
      tekenBalk();
    }, 20000);
    tekenBalk();
  });
  kSluiten.addEventListener("click", () => {
    const n = concepten.length;
    if (n && !confirm(`${n} niet opgeslagen ${n === 1 ? "opmerking gaat" : "opmerkingen gaan"} verloren. Toch sluiten?`)) return;
    concepten = [];
    bewaar();
    removeEventListener("beforeunload", voorVertrek);
    window.close();
    // Lukt sluiten niet (tabblad niet door het beheer geopend), dan de revisiestand uit.
    setTimeout(stop, 200);
  });

  for (const t of ["pointerdown", "mousedown", "pointerup", "mouseup", "dblclick", "auxclick", "contextmenu", "submit"]) addEventListener(t, blokkeer, true);
  addEventListener("click", klik, true);
  addEventListener("keydown", toets, true);
  document.addEventListener("mousemove", beweeg, true);
  document.documentElement.addEventListener("mouseleave", weg);
  addEventListener("scroll", plan, { passive: true, capture: true });
  addEventListener("resize", plan);
  addEventListener("beforeunload", voorVertrek);
  zetModus("opmerken");

  // Animaties verplaatsen elementen zonder scroll; de verbinding met het beheer kan wegvallen.
  const tik = setInterval(() => {
    plan();
    tekenBalk();
  }, 500);
  const hallo = () => stuur({ hallo: true, pad });
  const hartslag = setInterval(hallo, 2500);
  hallo();

  // Een andere pagina (link in de bladerstand): opmerkingen van die pagina vragen.
  const padTik = setInterval(() => {
    const nu = huidigPad();
    if (nu === pad) return;
    // Een half geschreven nieuwe opmerking niet weggooien: klaarzetten op de vorige pagina.
    if (vak?.soort === "nieuw") {
      const t = pop.querySelector("textarea")?.value.trim();
      const p = pop.querySelector("select")?.value as Prioriteit | undefined;
      if (t) {
        concepten = [...concepten, { sleutel: crypto.randomUUID(), pad: vak.pad, punt: vak.punt, beschrijving: t, prioriteit: p ?? "normaal" }];
        bewaar();
      }
    }
    if (vak) sluitVak();
    pad = nu;
    opmerkingen = [];
    hallo();
    plan();
    tekenBalk();
  }, 300);

  const ontvang = (data: unknown) => {
    const d = data as Record<string, unknown>;
    if (d.venster !== true) return;
    laatsteAntwoord = Date.now();
    if (typeof d.naam === "string") naam = d.naam.slice(0, 80);
    if ("pins" in d && (typeof d.pad !== "string" || d.pad === pad)) {
      opmerkingen = leesOpmerkingen(d.pins);
      if (vak?.soort === "pin" && !opmerkingen.some((o) => vak?.soort === "pin" && o.id === vak.id)) sluitVak();
    }
    if (d.resultaat && typeof d.resultaat === "object") {
      const r = d.resultaat as { opgeslagen?: unknown; fout?: unknown };
      const ok = new Set(Array.isArray(r.opgeslagen) ? r.opgeslagen.filter((s): s is string => typeof s === "string") : []);
      const n = concepten.filter((c) => ok.has(c.sleutel)).length;
      concepten = concepten.filter((c) => !ok.has(c.sleutel));
      if (vak?.soort === "concept" && ok.has(vak.sleutel)) sluitVak();
      bewaar();
      bezig = false;
      clearTimeout(wachtOpAntwoord);
      const fout = typeof r.fout === "string" ? r.fout.slice(0, 200) : "";
      melding = fout
        ? { tekst: n ? `${n} opgeslagen. ${fout}` : fout, letOp: true, tot: Date.now() + 8000 }
        : { tekst: `${n} ${n === 1 ? "opmerking" : "opmerkingen"} opgeslagen.`, letOp: false, tot: Date.now() + 4000 };
      hallo();
    }
    plan();
    tekenBalk();
  };

  function stop() {
    for (const t of ["pointerdown", "mousedown", "pointerup", "mouseup", "dblclick", "auxclick", "contextmenu", "submit"]) removeEventListener(t, blokkeer, true);
    removeEventListener("click", klik, true);
    removeEventListener("keydown", toets, true);
    document.removeEventListener("mousemove", beweeg, true);
    document.documentElement.removeEventListener("mouseleave", weg);
    removeEventListener("scroll", plan, { capture: true });
    removeEventListener("resize", plan);
    removeEventListener("beforeunload", voorVertrek);
    clearInterval(tik);
    clearInterval(hartslag);
    clearInterval(padTik);
    clearTimeout(wachtOpAntwoord);
    cancelAnimationFrame(raf);
    document.documentElement.classList.remove("rv-opmerken");
    for (const el of [stijl, laag, kader, balk, pop]) el.remove();
  }
  tekenBalk();
  return { ontvang, stop };
}
