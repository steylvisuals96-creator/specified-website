"use client";

// Navigatie. Desktop: de smalle rail met hoofdgroepen en een menukolom die bij hover openschuift
// (components/RailMenu.tsx). Telefoon: balk bovenaan en een vaste tabbalk onderaan, met "Meer" voor de rest.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { uitloggen } from "@/lib/auth-acties";
import { groepenVoor, isActief } from "@/lib/menu";
import Icoon from "./Iconen";
import { Teken } from "./Merk";
import RailMenu, { type Tellers } from "./RailMenu";
import ThemaKnop from "./ThemaKnop";
import { openZoekpalet } from "./Zoekpalet";

export type { Tellers };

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

export default function Nav({ naam, email, beheerder, tellers }: { naam: string; email: string; beheerder: boolean; tellers: Tellers }) {
  const pad = usePathname();
  const [meer, setMeer] = useState(false);
  const groepen = groepenVoor(beheerder);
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
      <RailMenu pad={pad} groepen={groepen} tellers={tellers} naam={naam} email={email} />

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
          pb-[calc(env(safe-area-inset-bottom)+5.5rem)] transition-transform duration-300 ease-[var(--ease-uit)] ${meer ? "translate-y-0" : "translate-y-full"}`}
      >
        <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-[var(--streep)]" aria-hidden="true" />
        <div className="px-5 pt-4 grid grid-cols-2 gap-x-4 gap-y-6">
          {groepen.map((g, i) => (
            <div
              key={g.naam}
              className="transition-[opacity,transform] duration-[260ms] ease-[var(--ease-uit)] motion-reduce:!transition-none"
              style={{ opacity: meer ? 1 : 0, transform: meer ? "none" : "translateY(8px)", transitionDelay: meer ? `${60 + i * 35}ms` : "0ms" }}
            >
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
