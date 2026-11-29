"use client";

// Navigatie in de UI van de dashboardkit. Desktop: twee kolommen in het app-venster, een inktzwarte
// pill-rail (beeldmerk, hoofdonderdelen, thema, account) en een menukolom met werkruimte, zoekveld,
// alle pagina's met icoon en teller, een glijdend blokje achter de actieve pagina en een gebruikerskaart.
// Telefoon: balk bovenaan en een vaste tabbalk onderaan, met "Meer" voor de rest.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { uitloggen } from "@/lib/auth-acties";
import { GROEPEN, isActief } from "@/lib/menu";
import Icoon from "./Iconen";
import { Teken } from "./Merk";
import ThemaKnop from "./ThemaKnop";
import { openZoekpalet } from "./Zoekpalet";

/** Aantallen naast menu-items, per href. */
export type Tellers = Partial<Record<string, number>>;
/** Welke tellers om aandacht vragen (limoen badge). */
const AANDACHT = new Set(["/revisies"]);

const RAIL = ["/", "/vacatures", "/blog", "/homepage", "/media", "/revisies"];

const TABS = [
  { href: "/", label: "Overzicht", icoon: "overzicht" as const },
  { href: "/vacatures", label: "Vacatures", icoon: "vacatures" as const },
  { href: "/blog", label: "Blog", icoon: "blog" as const },
  { href: "/homepage", label: "Homepage", icoon: "homepage" as const },
];

// De rand in de richting van de beweging vertrekt eerst en sneller, de achterste komt erachteraan:
// zo rekt het blokje even uit.
const SNEL = "0.34s cubic-bezier(.215,.61,.355,1)";
const TRAAG = "0.52s cubic-bezier(.645,.045,.355,1)";

function initialen(naam: string) {
  const d = naam.trim().split(/\s+/);
  return ((d[0]?.[0] ?? "") + (d.length > 1 ? d[d.length - 1][0] : "")).toUpperCase() || "S";
}

function ZijLijst({ pad, groepen, tellers }: { pad: string; groepen: typeof GROEPEN; tellers: Tellers }) {
  const doos = useRef<HTMLDivElement>(null);
  const vorige = useRef<number | null>(null);
  const [blok, setBlok] = useState({ boven: 0, onder: 0, omlaag: true, zichtbaar: false });

  useLayoutEffect(() => {
    const plaats = () => {
      const d = doos.current;
      const el = d?.querySelector<HTMLElement>('[aria-current="page"]');
      if (!d || !el) return setBlok((b) => ({ ...b, zichtbaar: false }));
      const r = el.getBoundingClientRect();
      const rd = d.getBoundingClientRect();
      const boven = r.top - rd.top;
      const omlaag = vorige.current === null || boven >= vorige.current;
      vorige.current = boven;
      setBlok({ boven, onder: rd.bottom - r.bottom, omlaag, zichtbaar: true });
    };
    plaats();
    addEventListener("resize", plaats);
    return () => removeEventListener("resize", plaats);
  }, [pad]);

  return (
    <div ref={doos} className="relative flex flex-col gap-5">
      <span
        aria-hidden="true"
        className="absolute inset-x-0 rounded-[9px] bg-[var(--actief)] shadow-[var(--schaduw-klein)] border border-[var(--glasrand)] motion-reduce:!transition-none"
        style={{
          top: blok.boven,
          bottom: blok.onder,
          opacity: blok.zichtbaar ? 1 : 0,
          transition: `top ${blok.omlaag ? TRAAG : SNEL}, bottom ${blok.omlaag ? SNEL : TRAAG}, opacity .2s`,
        }}
      />
      {groepen.map((g) => (
        <div key={g.naam} className="relative z-[1]">
          <p className="etiket px-2.5 mb-1.5">{g.naam}</p>
          <ul className="flex flex-col gap-px">
            {g.links.map((l) => {
              const actief = isActief(pad, l.href);
              const n = tellers[l.href];
              return (
                <li key={l.href}>
                  <Link
                    href={l.href}
                    aria-current={actief ? "page" : undefined}
                    className={`flex items-center gap-2.5 px-2.5 py-[7px] rounded-[9px] text-[13.5px] transition-colors ${
                      actief ? "text-[var(--tekst)] font-medium" : "text-[var(--stil)] hover:text-[var(--tekst)] hover:bg-[var(--vlak)]"
                    }`}
                  >
                    <Icoon naam={l.icoon} className={`w-4 h-4 ${actief ? "text-[var(--tekst)]" : "text-[var(--zwak)]"}`} />
                    <span className="flex-1 min-w-0 truncate">{l.label}</span>
                    {n ? (
                      <span className="teller" data-toon={AANDACHT.has(l.href) ? "let-op" : undefined}>
                        {n}
                      </span>
                    ) : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}

export default function Nav({ naam, email, beheerder, tellers }: { naam: string; email: string; beheerder: boolean; tellers: Tellers }) {
  const pad = usePathname();
  const [meer, setMeer] = useState(false);
  const groepen = GROEPEN.map((g) => ({ ...g, links: g.links.filter((l) => beheerder || !l.alleenBeheerder) })).filter((g) => g.links.length);
  const alle = groepen.flatMap((g) => g.links);
  const rail = RAIL.map((h) => alle.find((l) => l.href === h)).filter((l) => l !== undefined);
  const tabs = TABS.filter((t) => beheerder || t.href !== "/homepage");

  useEffect(() => setMeer(false), [pad]);
  useEffect(() => {
    if (!meer) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setMeer(false);
    addEventListener("keydown", esc);
    document.documentElement.style.overflow = "hidden";
    return () => {
      removeEventListener("keydown", esc);
      document.documentElement.style.overflow = "";
    };
  }, [meer]);

  const inTabs = tabs.some((t) => isActief(pad, t.href));
  const kolommen = tabs.length + 1;
  const tabIndex = meer || !inTabs ? tabs.length : tabs.findIndex((t) => isActief(pad, t.href));
  const vorigeTab = useRef(tabIndex);
  const naarRechts = tabIndex >= vorigeTab.current;
  useEffect(() => {
    vorigeTab.current = tabIndex;
  }, [tabIndex]);

  const railKnop = "grid place-items-center w-9 h-9 rounded-full transition-colors";

  return (
    <>
      {/* Desktop: pill-rail */}
      <div className="hidden md:block md:sticky md:top-3 md:h-[calc(100dvh-24px)] py-2.5 pl-2.5">
        <nav aria-label="Snelmenu" className="h-full w-[50px] rounded-full bg-[var(--rail)] text-[var(--rail-stil)] flex flex-col items-center gap-1 py-3 shadow-[0_8px_24px_-10px_rgba(0,0,0,.45)]">
          <Link href="/" className="grid place-items-center w-9 h-9 mb-3" aria-label="Overzicht">
            <Teken grootte={22} />
          </Link>
          {rail.map((r) => {
            const actief = isActief(pad, r.href);
            return (
              <Link
                key={r.href}
                href={r.href}
                title={r.label}
                aria-label={r.label}
                aria-current={actief ? "page" : undefined}
                className={`${railKnop} ${actief ? "bg-[rgba(233,231,221,.14)] text-limoen" : "hover:text-[var(--rail-tekst)] hover:bg-[rgba(233,231,221,.07)]"}`}
              >
                <Icoon naam={r.icoon} className="w-[18px] h-[18px]" />
              </Link>
            );
          })}
          <div className="mt-auto flex flex-col items-center gap-1.5">
            <ThemaKnop className={`${railKnop} hover:text-[var(--rail-tekst)] hover:bg-[rgba(233,231,221,.07)]`} />
            <Link
              href="/account"
              title="Account"
              aria-label={`Account van ${naam}`}
              className="grid place-items-center w-9 h-9 rounded-full bg-[rgba(233,231,221,.12)] text-[11.5px] font-semibold text-[var(--rail-tekst)] hover:bg-limoen hover:text-[#14140e] transition-colors"
            >
              {initialen(naam)}
            </Link>
          </div>
        </nav>
      </div>

      {/* Desktop: menukolom */}
      <nav aria-label="Hoofdmenu" className="hidden md:flex md:sticky md:top-3 md:h-[calc(100dvh-24px)] flex-col gap-5 overflow-y-auto px-3 py-2.5 border-r border-[var(--lijn)]">
        <Link href="/" className="flex items-center gap-2.5 p-2 rounded-[12px] bg-[var(--paneel-sterk)] border border-[var(--glasrand)] shadow-[var(--schaduw-klein)]" aria-label="Overzicht">
          <span className="grid place-items-center w-8 h-8 rounded-[8px] bg-[var(--rail)] flex-none">
            <Teken grootte={17} />
          </span>
          <span className="min-w-0 leading-tight">
            <span className="block text-[13.5px] font-semibold">Specified</span>
            <span className="block text-[11.5px] text-[var(--zwak)] truncate">Beheer van de website</span>
          </span>
        </Link>

        <button
          type="button"
          onClick={openZoekpalet}
          className="flex items-center gap-2 h-9 px-2.5 rounded-[9px] bg-[var(--veld)] border border-[var(--glasrand)] text-[13px] text-[var(--zwak)] hover:border-[var(--streep)] transition-colors"
        >
          <Icoon naam="zoek" className="w-4 h-4" />
          <span className="flex-1 text-left">Zoeken</span>
          <kbd className="font-mono text-[10.5px] px-1.5 py-0.5 rounded-[5px] bg-[var(--vlak)] border border-[var(--lijn)]">⌘K</kbd>
        </button>

        <ZijLijst pad={pad} groepen={groepen} tellers={tellers} />

        <div className="mt-auto flex items-center gap-2.5 p-2 rounded-[12px] border border-[var(--lijn)]">
          <span className="grid place-items-center w-8 h-8 rounded-full bg-[var(--rail)] text-[var(--rail-tekst)] text-[11px] font-semibold flex-none">{initialen(naam)}</span>
          <span className="min-w-0 flex-1 leading-tight">
            <span className="block text-[13px] font-medium truncate">{naam}</span>
            <span className="block text-[11.5px] text-[var(--zwak)] truncate">{email}</span>
          </span>
          <form action={uitloggen}>
            <button type="submit" title="Uitloggen" aria-label="Uitloggen" className="grid place-items-center w-8 h-8 rounded-full text-[var(--zwak)] hover:text-[var(--tekst)] hover:bg-[var(--vlak)] transition-colors">
              <Icoon naam="uit" className="w-4 h-4" />
            </button>
          </form>
        </div>
      </nav>

      {/* Telefoon: balk bovenaan */}
      <header className="md:hidden sticky top-0 z-30 flex items-center gap-3 bg-[var(--balk)] backdrop-blur-xl border-b border-[var(--lijn)] px-4 pt-[calc(env(safe-area-inset-top)+10px)] pb-2.5">
        <span className="grid place-items-center w-8 h-8 rounded-[8px] bg-[var(--rail)]">
          <Teken grootte={17} />
        </span>
        <span className="text-[15px] font-semibold">Beheer</span>
        <button type="button" onClick={openZoekpalet} aria-label="Zoeken" className="ml-auto grid place-items-center w-10 h-10 text-[var(--stil)]">
          <Icoon naam="zoek" className="w-[18px] h-[18px]" />
        </button>
        <ThemaKnop className="grid place-items-center w-10 h-10 -mr-2 text-[var(--stil)]" />
      </header>

      {/* Telefoon: tabbalk onderaan */}
      <nav
        aria-label="Snelmenu"
        className="md:hidden fixed inset-x-0 bottom-0 z-40 bg-[var(--balk)] backdrop-blur-xl border-t border-[var(--lijn)] pb-[env(safe-area-inset-bottom)] select-none"
      >
        <span
          aria-hidden="true"
          className="absolute top-0 h-[2px] rounded-full bg-[var(--accent)] motion-reduce:!transition-none"
          style={{
            left: `calc(${(tabIndex * 100) / kolommen}% + 6%)`,
            right: `calc(${((kolommen - 1 - tabIndex) * 100) / kolommen}% + 6%)`,
            transition: `left ${naarRechts ? TRAAG : SNEL}, right ${naarRechts ? SNEL : TRAAG}`,
          }}
        />
        <ul className="grid" style={{ gridTemplateColumns: `repeat(${kolommen}, minmax(0, 1fr))` }}>
          {tabs.map((t) => {
            const actief = isActief(pad, t.href) && !meer;
            return (
              <li key={t.href}>
                <Link
                  href={t.href}
                  aria-current={actief ? "page" : undefined}
                  className={`flex flex-col items-center gap-1 pt-2.5 pb-2.5 text-[11px] font-medium active:opacity-60 transition-opacity ${
                    actief ? "text-[var(--tekst)]" : "text-[var(--zwak)]"
                  }`}
                >
                  <Icoon naam={t.icoon} className="w-6 h-6" dik={actief ? 1.8 : 1.4} />
                  {t.label}
                </Link>
              </li>
            );
          })}
          <li>
            <button
              type="button"
              onClick={() => setMeer((m) => !m)}
              aria-expanded={meer}
              aria-controls="meer-paneel"
              className={`w-full flex flex-col items-center gap-1 pt-2.5 pb-2.5 text-[11px] font-medium active:opacity-60 ${
                meer || !inTabs ? "text-[var(--tekst)]" : "text-[var(--zwak)]"
              }`}
            >
              <Icoon naam="meer" className="w-6 h-6" dik={1.4} />
              Meer
            </button>
          </li>
        </ul>
      </nav>

      {/* Telefoon: Meer-paneel */}
      <div
        className={`md:hidden fixed inset-0 z-30 bg-[var(--overlay)] transition-opacity duration-200 ${meer ? "opacity-100" : "opacity-0 pointer-events-none"}`}
        onClick={() => setMeer(false)}
        aria-hidden="true"
      />
      <div
        id="meer-paneel"
        role="dialog"
        aria-modal="true"
        aria-label="Alle pagina's"
        aria-hidden={!meer}
        inert={!meer}
        className={`md:hidden fixed inset-x-0 bottom-0 z-35 max-h-[82dvh] overflow-y-auto overscroll-contain rounded-t-[22px] bg-[var(--zwevend)] backdrop-blur-2xl border-t border-[var(--glasrand)]
          pb-[calc(env(safe-area-inset-bottom)+5.5rem)] transition-transform duration-300 ease-[cubic-bezier(.2,.8,.2,1)] ${meer ? "translate-y-0" : "translate-y-full"}`}
      >
        <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-[var(--streep)]" aria-hidden="true" />
        <div className="px-5 pt-4 grid grid-cols-2 gap-x-4 gap-y-6">
          {groepen.map((g) => (
            <div key={g.naam}>
              <p className="etiket mb-2">{g.naam}</p>
              <ul>
                {g.links.map((l) => {
                  const actief = isActief(pad, l.href);
                  return (
                    <li key={l.href}>
                      <Link
                        href={l.href}
                        aria-current={actief ? "page" : undefined}
                        className={`flex items-center gap-2.5 py-2 text-[15px] active:opacity-60 ${actief ? "text-[var(--tekst)] font-medium" : "text-[var(--stil)]"}`}
                      >
                        <Icoon naam={l.icoon} className="w-[18px] h-[18px]" />
                        {l.label}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
        <form action={uitloggen} className="px-5 mt-8">
          <button type="submit" className="tekstknop">
            Uitloggen ({naam})
          </button>
        </form>
      </div>
    </>
  );
}
