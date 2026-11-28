"use client";

// Navigatie, opgebouwd zoals de dashboardkit: links een smalle inktzwarte rail met het beeldmerk, de
// hoofdonderdelen als iconen en onderaan thema en account; ernaast een lichte matglazen menukolom met
// alle pagina's, tellers en één glijdend blokje achter de actieve pagina.
// Telefoon: smalle balk bovenaan en een vaste tabbalk onderaan, met "Meer" voor de rest.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { uitloggen } from "@/lib/auth-acties";
import { Teken } from "./Merk";
import ThemaKnop from "./ThemaKnop";

/** Aantallen naast menu-items, per href. */
export type Tellers = Partial<Record<string, number>>;
/** Welke tellers om aandacht vragen (getinte badge). */
const AANDACHT = new Set(["/revisies"]);

type NavLink = { href: string; label: string; alleenBeheerder?: boolean };

const GROEPEN: { naam: string; links: NavLink[] }[] = [
  {
    naam: "Website",
    links: [
      { href: "/", label: "Overzicht" },
      { href: "/vacatures", label: "Vacatures" },
      { href: "/blog", label: "Blog" },
      { href: "/homepage", label: "Homepage", alleenBeheerder: true },
      { href: "/paginas", label: "Pagina's", alleenBeheerder: true },
      { href: "/seizoensthema", label: "Seizoensthema", alleenBeheerder: true },
      { href: "/seo", label: "SEO-bot", alleenBeheerder: true },
      { href: "/team", label: "Team" },
      { href: "/media", label: "Media" },
    ],
  },
  {
    naam: "Beheer",
    links: [
      { href: "/revisies", label: "Revisies" },
      { href: "/gebruikers", label: "Gebruikers", alleenBeheerder: true },
      { href: "/logboek", label: "Logboek", alleenBeheerder: true },
      { href: "/account", label: "Account" },
    ],
  },
];

const isActief = (pad: string, href: string) => (href === "/" ? pad === "/" : pad === href || pad.startsWith(`${href}/`));

const ICOON = {
  overzicht: (
    <>
      <rect x="4" y="4" width="7" height="7" />
      <rect x="13" y="4" width="7" height="4" />
      <rect x="13" y="10" width="7" height="10" />
      <rect x="4" y="13" width="7" height="7" />
    </>
  ),
  vacatures: (
    <>
      <rect x="3.5" y="7" width="17" height="12.5" />
      <path d="M9 7V4.5h6V7M3.5 12.5h17" />
    </>
  ),
  blog: <path d="M5 4h10l4 4v12H5zM15 4v4h4M8.5 12h7M8.5 15.5h7" />,
  homepage: (
    <>
      <rect x="3.5" y="4.5" width="17" height="15" />
      <path d="M3.5 8.5h17M7 12.5h6M7 15.5h10" />
    </>
  ),
  media: (
    <>
      <rect x="3.5" y="5" width="17" height="14" />
      <path d="m3.5 16 5-5 4 4 2.5-2.5 5.5 5.5" />
      <circle cx="15.5" cy="9" r="1.4" />
    </>
  ),
  revisies: <path d="M4 5h16v11H11l-4.5 3.5V16H4z M8 9.5h8M8 12.5h5" />,
  meer: (
    <>
      <rect x="4" y="4" width="6.5" height="6.5" />
      <rect x="13.5" y="4" width="6.5" height="6.5" />
      <rect x="4" y="13.5" width="6.5" height="6.5" />
      <rect x="13.5" y="13.5" width="6.5" height="6.5" />
    </>
  ),
};

const TABS = [
  { href: "/", label: "Overzicht", icoon: ICOON.overzicht },
  { href: "/vacatures", label: "Vacatures", icoon: ICOON.vacatures },
  { href: "/blog", label: "Blog", icoon: ICOON.blog },
  { href: "/homepage", label: "Homepage", icoon: ICOON.homepage },
];

// De rand in de richting van de beweging vertrekt eerst en sneller, de achterste komt erachteraan:
// zo rekt het blokje even uit (zelfde beweging als in de studio).
const SNEL = "0.34s cubic-bezier(.215,.61,.355,1)";
const TRAAG = "0.52s cubic-bezier(.645,.045,.355,1)";

const RAIL = [
  { href: "/", label: "Overzicht", icoon: ICOON.overzicht },
  { href: "/vacatures", label: "Vacatures", icoon: ICOON.vacatures },
  { href: "/blog", label: "Blog", icoon: ICOON.blog },
  { href: "/homepage", label: "Homepage", icoon: ICOON.homepage, alleenBeheerder: true },
  { href: "/media", label: "Media", icoon: ICOON.media },
  { href: "/revisies", label: "Revisies", icoon: ICOON.revisies },
];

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
    <div ref={doos} className="relative flex flex-col gap-7">
      <span
        aria-hidden="true"
        className="absolute inset-x-0 rounded-[2px] bg-[var(--paneel-sterk)] border border-[var(--glasrand)] motion-reduce:!transition-none"
        style={{
          top: blok.boven,
          bottom: blok.onder,
          opacity: blok.zichtbaar ? 1 : 0,
          transition: `top ${blok.omlaag ? TRAAG : SNEL}, bottom ${blok.omlaag ? SNEL : TRAAG}, opacity .2s`,
        }}
      />
      {groepen.map((g) => (
        <div key={g.naam} className="relative z-[1]">
          <p className="px-3 mb-1.5 text-[18px] text-[var(--zwak)] kop">{g.naam}</p>
          <ul className="flex flex-col">
            {g.links.map((l) => {
              const actief = isActief(pad, l.href);
              const n = tellers[l.href];
              return (
                <li key={l.href}>
                  <Link
                    href={l.href}
                    aria-current={actief ? "page" : undefined}
                    className={`relative flex items-center gap-2.5 px-3 py-[7px] text-[14px] transition-colors ${
                      actief ? "text-[var(--tekst)] font-medium" : "text-[var(--stil)] hover:text-[var(--tekst)]"
                    }`}
                  >
                    <span className={`h-3.5 w-[2px] transition-colors ${actief ? "bg-[var(--accent)]" : "bg-transparent"}`} aria-hidden="true" />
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

  return (
    <>
      {/* Desktop: rail + menukolom */}
      <nav aria-label="Hoofdmenu" className="hidden md:flex md:sticky md:top-0 md:h-dvh md:p-3 gap-2">
        <div className="flex flex-col items-center gap-1.5 w-[56px] flex-none rounded-[var(--r)] bg-[var(--rail)] py-4 text-[var(--rail-stil)]">
          <Link href="/" className="grid place-items-center w-10 h-10 mb-3" aria-label="Overzicht">
            <Teken grootte={24} />
          </Link>
          {RAIL.filter((r) => beheerder || !r.alleenBeheerder).map((r) => {
            const actief = isActief(pad, r.href);
            return (
              <Link
                key={r.href}
                href={r.href}
                title={r.label}
                aria-label={r.label}
                aria-current={actief ? "page" : undefined}
                className={`grid place-items-center w-10 h-10 rounded-[var(--r)] transition-colors ${
                  actief ? "bg-[rgba(233,231,221,.12)] text-limoen" : "hover:text-[var(--rail-tekst)] hover:bg-[rgba(233,231,221,.06)]"
                }`}
              >
                <svg viewBox="0 0 24 24" className="w-5 h-5 fill-none stroke-current stroke-[1.5]" strokeLinejoin="round" aria-hidden="true">
                  {r.icoon}
                </svg>
              </Link>
            );
          })}
          <div className="mt-auto flex flex-col items-center gap-2">
            <ThemaKnop className="grid place-items-center w-10 h-10 rounded-[var(--r)] transition-colors hover:text-[var(--rail-tekst)] hover:bg-[rgba(233,231,221,.06)]" />
            <Link
              href="/account"
              title="Account"
              aria-label={`Account van ${naam}`}
              className="grid place-items-center w-9 h-9 rounded-[var(--r)] border border-[rgba(233,231,221,.2)] text-[12px] font-semibold text-[var(--rail-tekst)] hover:border-limoen transition-colors"
            >
              {initialen(naam)}
            </Link>
          </div>
        </div>
        <div className="glas flex flex-col gap-8 flex-1 min-w-0 overflow-y-auto px-3 py-6">
          <Link href="/" className="px-3 block" aria-label="Overzicht">
            <span className="kop text-[28px] block">Specified</span>
            <span className="block text-[13px] text-[var(--stil)] -mt-0.5">Beheer van de website</span>
          </Link>
          <ZijLijst pad={pad} groepen={groepen} tellers={tellers} />
          <div className="mt-auto px-3 pt-4 border-t border-[var(--lijn)] flex flex-col gap-0.5">
            <p className="text-[13.5px] font-medium truncate">{naam}</p>
            <p className="text-[12.5px] text-[var(--zwak)] truncate">{email}</p>
            <form action={uitloggen} className="mt-2">
              <button type="submit" className="tekstknop">
                Uitloggen
              </button>
            </form>
          </div>
        </div>
      </nav>

      {/* Telefoon: balk bovenaan */}
      <header className="md:hidden sticky top-0 z-30 flex items-center gap-3 bg-[var(--balk)] backdrop-blur-xl border-b border-[var(--lijn)] px-4 pt-[calc(env(safe-area-inset-top)+10px)] pb-2.5">
        <span className="grid place-items-center w-8 h-8 rounded-[var(--r)] bg-[var(--rail)]">
          <Teken grootte={18} />
        </span>
        <span className="kop text-[22px] pt-[3px]">Beheer</span>
        <ThemaKnop className="ml-auto grid place-items-center w-10 h-10 -mr-2 text-[var(--stil)]" />
      </header>

      {/* Telefoon: tabbalk onderaan */}
      <nav
        aria-label="Snelmenu"
        className="md:hidden fixed inset-x-0 bottom-0 z-40 bg-[var(--balk)] backdrop-blur-xl border-t border-[var(--lijn)] pb-[env(safe-area-inset-bottom)] select-none"
      >
        <span
          aria-hidden="true"
          className="absolute bottom-[calc(env(safe-area-inset-bottom)+4px)] h-[2px] bg-[var(--accent)] motion-reduce:!transition-none"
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
                    actief ? "text-[var(--tekst)]" : "text-[var(--stil)]"
                  }`}
                >
                  <svg viewBox="0 0 24 24" className={`w-6 h-6 fill-none stroke-current ${actief ? "stroke-[1.8]" : "stroke-[1.4]"}`} strokeLinejoin="round" aria-hidden="true">
                    {t.icoon}
                  </svg>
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
                meer || !inTabs ? "text-[var(--tekst)]" : "text-[var(--stil)]"
              }`}
            >
              <svg viewBox="0 0 24 24" className="w-6 h-6 fill-none stroke-current stroke-[1.4]" strokeLinejoin="round" aria-hidden="true">
                {ICOON.meer}
              </svg>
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
        className={`md:hidden fixed inset-x-0 bottom-0 z-35 max-h-[82dvh] overflow-y-auto overscroll-contain bg-[var(--zwevend)] backdrop-blur-2xl border-t border-[var(--glasrand)]
          pb-[calc(env(safe-area-inset-bottom)+5.5rem)] transition-transform duration-300 ease-[cubic-bezier(.2,.8,.2,1)] ${meer ? "translate-y-0" : "translate-y-full"}`}
      >
        <div className="mx-auto mt-2.5 h-[3px] w-10 bg-[var(--lijn)]" aria-hidden="true" />
        <div className="px-6 pt-4 grid grid-cols-2 gap-x-6 gap-y-7">
          {groepen.map((g) => (
            <div key={g.naam}>
              <p className="kop text-[20px] mb-1.5">{g.naam}</p>
              <ul>
                {g.links.map((l) => {
                  const actief = isActief(pad, l.href);
                  return (
                    <li key={l.href}>
                      <Link
                        href={l.href}
                        aria-current={actief ? "page" : undefined}
                        className={`block py-2 text-[15px] active:opacity-60 ${actief ? "text-[var(--tekst)] font-medium underline decoration-[var(--accent)] decoration-2 underline-offset-[5px]" : "text-[var(--stil)]"}`}
                      >
                        {l.label}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
        <form action={uitloggen} className="px-6 mt-8">
          <button type="submit" className="tekstknop">
            Uitloggen ({naam})
          </button>
        </form>
      </div>
    </>
  );
}
