/**
 * De eigenlijke revisiestand, pas geladen als het beheer zich meldt (components/RevisieModus.tsx).
 *
 * Twee standen:
 * - "opmerken": een klik opent geen link of knop maar stuurt de plek naar het beheer,
 *   dat er een opmerking bij vraagt. Het element onder de muis krijgt een kader.
 * - "bladeren": de site werkt gewoon, zodat je naar een andere pagina kunt gaan.
 *
 * In beide standen staan de bestaande opmerkingen als genummerde spelden op de pagina.
 * Een speld hangt aan het aangeklikte element (anker), zodat ze meeschuift met
 * animaties en andere schermbreedtes; lukt dat niet, dan op de bewaarde paginaplek.
 *
 * Opmerkingen zijn tekst van gebruikers: alleen textContent, nooit innerHTML.
 */

type Pin = { id: string; nr: string; anker: string | null; anker_x: number | null; anker_y: number | null; punt_x: number | null; punt_y: number | null; actief: boolean; afgerond: boolean };
type Modus = "opmerken" | "bladeren";

export const tekst = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : null);
export const getal = (v: unknown, min: number, max: number) => (typeof v === "number" && Number.isFinite(v) && v >= min && v <= max ? v : null);
export const rond = (n: number, d = 4) => Math.round(n * 10 ** d) / 10 ** d;

function leesPins(v: unknown): Pin[] {
  if (!Array.isArray(v)) return [];
  return v.slice(0, 300).flatMap((p): Pin[] => {
    if (!p || typeof p !== "object") return [];
    const o = p as Record<string, unknown>;
    const id = tekst(o.id, 64);
    if (!id) return [];
    return [{
      id,
      nr: tekst(o.nr, 4) ?? "",
      anker: tekst(o.anker, 300),
      anker_x: getal(o.anker_x, 0, 1),
      anker_y: getal(o.anker_y, 0, 1),
      punt_x: getal(o.punt_x, 0, 100),
      punt_y: getal(o.punt_y, 0, 200000),
      actief: o.actief === true,
      afgerond: o.afgerond === true,
    }];
  });
}

export const UI = "data-revisie-ui";

/** Ids van React (useId) en dergelijke veranderen bij elke opbouw: daar hangen we niets aan. */
const vastId = (id: string) => /^[A-Za-z][\w-]{0,60}$/.test(id) && !/^(radix|headlessui|react)/i.test(id);

/**
 * Een kiezer die het element later terugvindt: de dichtste ouder met een
 * data-bewerk of vaste id als basis, dan het pad ernaartoe met nth-of-type.
 * Vorm: "<basis>@<n-de treffer>|<pad vanaf de basis>".
 */
export function maakAnker(el: Element): string | null {
  const pad: string[] = [];
  let n: Element | null = el;
  while (n && n !== document.body && pad.length < 8) {
    const bewerk = n.getAttribute("data-bewerk");
    const basis = bewerk ? `[data-bewerk="${CSS.escape(bewerk)}"]` : n.id && vastId(n.id) ? `#${CSS.escape(n.id)}` : null;
    if (basis) {
      const i = Array.from(document.querySelectorAll(basis)).indexOf(n);
      const anker = `${basis}@${Math.max(0, i)}|${pad.reverse().join(" > ")}`;
      return anker.length <= 300 ? anker : null;
    }
    const ouder: Element | null = n.parentElement;
    if (!ouder) break;
    const tag = n.tagName.toLowerCase();
    const zelfde = Array.from(ouder.children).filter((k) => k.tagName === n!.tagName);
    pad.push(zelfde.length > 1 ? `${tag}:nth-of-type(${zelfde.indexOf(n) + 1})` : tag);
    n = ouder;
  }
  if (n !== document.body) return null;
  const anker = `body@0|${pad.reverse().join(" > ")}`;
  return anker.length <= 300 ? anker : null;
}

export function vindAnker(anker: string): Element | null {
  const m = /^(.+?)@(\d+)\|(.*)$/.exec(anker);
  if (!m) return null;
  try {
    const basis = document.querySelectorAll(m[1])[Number(m[2])];
    if (!basis) return null;
    return m[3] ? basis.querySelector(`:scope > ${m[3]}`) : basis;
  } catch {
    return null;
  }
}

export function zichtbaar(el: Element) {
  const r = el.getBoundingClientRect();
  if (r.width <= 0 || r.height <= 0) return false;
  for (let n: Element | null = el; n; n = n.parentElement) {
    const s = getComputedStyle(n);
    if (s.visibility === "hidden" || s.display === "none" || parseFloat(s.opacity) < 0.05) return false;
  }
  return true;
}

/**
 * Het element waar iemand op klikte. Boven de scrollhero liggen lagen die klikken
 * opvangen; daarom zoeken we in de stapel onder de muis het eerste element met
 * eigen tekst of een beeld, en anders gewoon het bovenste.
 */
export function elementOp(x: number, y: number): Element | null {
  const stapel = document.elementsFromPoint(x, y).filter((el) => !el.closest(`[${UI}]`) && el !== document.documentElement && el !== document.body);
  const inhoud = stapel.find((el) =>
    /^(IMG|VIDEO|SVG|PICTURE|CANVAS|BUTTON|A|INPUT|TEXTAREA|SELECT|LABEL|text|tspan)$/i.test(el.tagName) ||
    Array.from(el.childNodes).some((k) => k.nodeType === Node.TEXT_NODE && k.textContent?.trim()),
  );
  return inhoud ?? stapel[0] ?? null;
}

export function tekstVan(el: Element) {
  const t = (el instanceof HTMLElement ? el.innerText : el.textContent) || el.getAttribute("aria-label") || el.getAttribute("alt") || el.getAttribute("title") || "";
  return t.replace(/\s+/g, " ").trim().slice(0, 300);
}

export type Punt = { breedte: number; punt_x: number; punt_y: number; anker: string | null; anker_x: number | null; anker_y: number | null; doel_tekst: string | null };

/** Pad van de pagina zonder ?v=: dat is de cachebreker van het beheer, geen deel van de pagina. */
export function huidigPad() {
  const zoek = new URLSearchParams(location.search);
  zoek.delete("v");
  const rest = zoek.toString();
  return `${location.pathname}${rest ? `?${rest}` : ""}`;
}

/** Alles wat we bewaren over de plek waar iemand klikte (zie de kolommen in de revisietabel). */
export function puntOp(x: number, y: number): Punt {
  const el = elementOp(x, y);
  const punt: Punt = {
    breedte: document.documentElement.clientWidth,
    punt_x: rond(Math.min(100, Math.max(0, ((x + scrollX) / Math.max(1, document.documentElement.scrollWidth)) * 100))),
    punt_y: Math.round(y + scrollY),
    anker: null,
    anker_x: null,
    anker_y: null,
    doel_tekst: null,
  };
  if (el) {
    const r = el.getBoundingClientRect();
    const anker = maakAnker(el);
    if (anker && r.width > 0 && r.height > 0) {
      punt.anker = anker;
      punt.anker_x = rond(Math.min(1, Math.max(0, (x - r.left) / r.width)));
      punt.anker_y = rond(Math.min(1, Math.max(0, (y - r.top) / r.height)));
    }
    punt.doel_tekst = tekstVan(el) || null;
  }
  return punt;
}

/** Plek op het scherm van een bewaarde plek, of null als ze er nu niet te zien is. */
export function plekVan(p: Pick<Punt, "anker" | "anker_x" | "anker_y"> & { punt_x: number | null; punt_y: number | null }): { x: number; y: number } | null {
  if (p.anker && p.anker_x !== null && p.anker_y !== null) {
    const el = vindAnker(p.anker);
    if (el && zichtbaar(el)) {
      const r = el.getBoundingClientRect();
      return { x: r.left + p.anker_x * r.width, y: r.top + p.anker_y * r.height };
    }
  }
  if (p.punt_x === null || p.punt_y === null) return null;
  return { x: (p.punt_x / 100) * document.documentElement.scrollWidth - scrollX, y: p.punt_y - scrollY };
}

export const STIJL = `
.rv-laag{position:fixed;inset:0;z-index:2147483000;pointer-events:none}
.rv-kader{position:fixed;z-index:2147482999;pointer-events:none;border:1.5px dashed rgba(223,253,123,.85);background:rgba(223,253,123,.07);border-radius:3px;opacity:0;transition:opacity .12s}
.rv-pin{position:fixed;pointer-events:auto;cursor:pointer;display:grid;place-items:center;min-width:28px;height:28px;padding:0 7px;box-sizing:border-box;border-radius:14px 14px 14px 3px;transform:translate(0,-100%);background:#dffd7b;color:#1e1e21;border:2px solid #1e1e21;box-shadow:0 4px 14px rgba(0,0,0,.35);font:700 12.5px/1 var(--font-sans,system-ui),sans-serif;transition:transform .15s ease-out,box-shadow .15s}
.rv-pin:hover{transform:translate(0,-100%) scale(1.12)}
.rv-pin[data-afgerond]{background:#9a9a9f}
.rv-pin[data-actief]{background:#fff;box-shadow:0 0 0 4px rgba(223,253,123,.65),0 4px 14px rgba(0,0,0,.35);transform:translate(0,-100%) scale(1.15)}
.rv-pin[data-nieuw]{background:#fff;animation:rv-in .25s ease-out}
.rv-pin:focus-visible{outline:2px solid #fff;outline-offset:2px}
@keyframes rv-in{from{transform:translate(0,-100%) scale(.4);opacity:0}}
html.rv-opmerken,html.rv-opmerken *{cursor:crosshair!important}
html.rv-opmerken .rv-pin{cursor:pointer!important}
@media (prefers-reduced-motion: reduce){.rv-pin,.rv-kader{transition:none;animation:none}}
`;

export function startRevisie(origin: string, beheer: Window) {
  const stuur = (data: Record<string, unknown>) => beheer.postMessage({ type: "specified-revisie", ...data }, origin);
  let modus: Modus = "opmerken";
  let pins: Pin[] = [];
  let concept: Pin | null = null;
  let getoond: string | null = null;

  const stijl = document.createElement("style");
  stijl.setAttribute(UI, "");
  stijl.textContent = STIJL;
  document.head.append(stijl);
  const laag = document.createElement("div");
  laag.setAttribute(UI, "");
  laag.className = "rv-laag";
  const kader = document.createElement("div");
  kader.setAttribute(UI, "");
  kader.className = "rv-kader";
  kader.setAttribute("aria-hidden", "true");
  document.body.append(kader, laag);

  const plek = plekVan;

  const knoppen = new Map<string, HTMLButtonElement>();
  const teken = () => {
    const alle = concept ? [...pins.filter((p) => p.id !== concept!.id), concept] : pins;
    const ids = new Set(alle.map((p) => p.id));
    for (const [id, k] of knoppen) {
      if (ids.has(id)) continue;
      k.remove();
      knoppen.delete(id);
    }
    for (const p of alle) {
      let k = knoppen.get(p.id);
      if (!k) {
        k = document.createElement("button");
        k.type = "button";
        k.className = "rv-pin";
        k.dataset.id = p.id;
        laag.append(k);
        knoppen.set(p.id, k);
      }
      k.textContent = p.nr || "+";
      k.setAttribute("aria-label", p.id === "nieuw" ? "Nieuwe opmerking" : `Opmerking ${p.nr}`);
      k.toggleAttribute("data-actief", p.actief);
      k.toggleAttribute("data-afgerond", p.afgerond);
      k.toggleAttribute("data-nieuw", p.id === "nieuw");
      const pos = plek(p);
      k.style.display = pos ? "" : "none";
      if (pos) {
        k.style.left = `${Math.round(pos.x)}px`;
        k.style.top = `${Math.round(pos.y)}px`;
      }
    }
  };
  let raf = 0;
  const plan = () => {
    if (!raf) raf = requestAnimationFrame(() => ((raf = 0), teken(), tekenKader()));
  };

  // Een speld die het beheer aanwijst (vanuit de lijst of een revisie) in beeld brengen.
  const toonPin = (id: string) => {
    const p = pins.find((x) => x.id === id);
    if (!p) return;
    const pos = plek(p);
    if (!pos) return;
    const doel = pos.y + scrollY - innerHeight * 0.38;
    scrollTo({ top: Math.max(0, doel), behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };

  // Kader rond het element onder de muis, alleen bij het opmerken.
  let muis: { x: number; y: number } | null = null;
  const tekenKader = () => {
    const el = modus === "opmerken" && muis ? elementOp(muis.x, muis.y) : null;
    if (!el) return void (kader.style.opacity = "0");
    const r = el.getBoundingClientRect();
    Object.assign(kader.style, { left: `${r.left - 4}px`, top: `${r.top - 3}px`, width: `${r.width + 8}px`, height: `${r.height + 6}px`, opacity: "1" });
  };

  const isPin = (e: Event) => e.target instanceof Element && !!e.target.closest(".rv-pin");
  const opPin = (e: MouseEvent) => {
    const k = e.target instanceof Element ? e.target.closest<HTMLElement>(".rv-pin") : null;
    if (!k?.dataset.id || k.dataset.id === "nieuw") return;
    e.preventDefault();
    e.stopImmediatePropagation();
    stuur({ open: k.dataset.id });
  };
  // Vóór alles op de pagina (capture op window): links, knoppen en de scrollhero
  // krijgen de klik niet te zien zolang we opmerken.
  const blokkeer = (e: Event) => {
    if (modus !== "opmerken" || isPin(e)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
  };
  const klik = (e: MouseEvent) => {
    if (isPin(e)) return opPin(e);
    if (modus !== "opmerken") return;
    e.preventDefault();
    e.stopImmediatePropagation();
    const punt = puntOp(e.clientX, e.clientY);
    concept = { id: "nieuw", nr: "+", ...punt, actief: true, afgerond: false };
    plan();
    stuur({ punt, pad: huidigPad() });
  };
  const beweeg = (e: MouseEvent) => {
    muis = { x: e.clientX, y: e.clientY };
    plan();
  };
  const weg = () => {
    muis = null;
    plan();
  };
  for (const t of ["pointerdown", "mousedown", "pointerup", "mouseup", "dblclick", "auxclick", "contextmenu", "submit"]) addEventListener(t, blokkeer, true);
  addEventListener("click", klik, true);
  document.addEventListener("mousemove", beweeg, true);
  document.documentElement.addEventListener("mouseleave", weg);
  addEventListener("scroll", plan, { passive: true, capture: true });
  addEventListener("resize", plan);
  // Animaties (scrollhero, onthullingen) verplaatsen elementen zonder scroll.
  const tik = setInterval(plan, 400);

  // Wisselt de pagina in het frame (een link in de bladerstand), dan meldt de site het nieuwe pad.
  let vorigPad = huidigPad();
  const padTik = setInterval(() => {
    if (huidigPad() === vorigPad) return;
    vorigPad = huidigPad();
    pins = [];
    concept = null;
    getoond = null;
    plan();
    stuur({ klaar: true, pad: vorigPad });
  }, 300);
  stuur({ klaar: true, pad: vorigPad });

  const ontvang = (data: unknown) => {
    const d = data as Record<string, unknown>;
    if (d.modus === "opmerken" || d.modus === "bladeren") modus = d.modus;
    document.documentElement.classList.toggle("rv-opmerken", modus === "opmerken");
    if ("pins" in d) pins = leesPins(d.pins);
    // Het beheer stuurt de concept-speld niet terug: weg zodra het formulier sluit.
    if (d.concept === false) concept = null;
    const toon = tekst(d.toon, 64);
    if (toon && toon !== getoond) {
      getoond = toon;
      // Even wachten: de pagina kan nog aan het opbouwen of animeren zijn.
      setTimeout(() => toonPin(toon), 350);
    }
    if (!toon) getoond = null;
    plan();
  };

  const stop = () => {
    for (const t of ["pointerdown", "mousedown", "pointerup", "mouseup", "dblclick", "auxclick", "contextmenu", "submit"]) removeEventListener(t, blokkeer, true);
    removeEventListener("click", klik, true);
    document.removeEventListener("mousemove", beweeg, true);
    document.documentElement.removeEventListener("mouseleave", weg);
    removeEventListener("scroll", plan, { capture: true });
    removeEventListener("resize", plan);
    clearInterval(tik);
    clearInterval(padTik);
    cancelAnimationFrame(raf);
    document.documentElement.classList.remove("rv-opmerken");
    stijl.remove();
    laag.remove();
    kader.remove();
  };
  return { ontvang, stop };
}
