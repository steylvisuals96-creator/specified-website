"use client";

// Desktopmenu: een smalle inktzwarte rail met de hoofdgroepen (Start, Inhoud, Website, Beheer).
// Zweef je over de rail, dan schuift de brede menukolom er soepel naast, over het werkvlak heen,
// met alle pagina's, tellers en een glijdend blokje; de groep onder de muis licht op. Weg met de
// muis (of Escape, of een klik op een pagina) en de kolom schuift weer dicht. Met het toetsenbord
// opent ze bij focus; op een tablet zonder muis opent een tik op een groepsicoon de kolom.
import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { uitloggen } from "@/lib/auth-acties";
import { isActief, type Groep } from "@/lib/menu";
import Icoon from "./Iconen";
import { Teken } from "./Merk";
import ThemaKnop from "./ThemaKnop";
import { openZoekpalet } from "./Zoekpalet";

export type Tellers = Partial<Record<string, number>>;
/** Welke tellers om aandacht vragen (limoen badge). */
const AANDACHT = new Set(["/revisies", "/leads"]);

const OPEN_NA = 70; // ms: niet openklappen als je er alleen langs schuift
const DICHT_NA = 220; // ms: even speling om de muis naar de kolom te brengen

// Het blokje achter de actieve pagina: de rand in de bewegingsrichting vertrekt eerst.
const SNEL = "0.34s cubic-bezier(.215,.61,.355,1)";
const TRAAG = "0.52s cubic-bezier(.645,.045,.355,1)";
// Openklappen: snel in, zacht uitlopend.
const ZACHT = "cubic-bezier(.16,1,.3,1)";

export function initialen(naam: string) {
  const d = naam.trim().split(/\s+/);
  return ((d[0]?.[0] ?? "") + (d.length > 1 ? d[d.length - 1][0] : "")).toUpperCase() || "S";
}

function Lijst({ pad, groepen, tellers, gehoverd, open, sluit }: { pad: string; groepen: Groep[]; tellers: Tellers; gehoverd: string | null; open: boolean; sluit: () => void }) {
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
    <div ref={doos} className="relative flex flex-col gap-1.5">
      <span
        aria-hidden="true"
        className="absolute inset-x-1.5 rounded-[9px] bg-[var(--actief)] shadow-[var(--schaduw-klein)] border border-[var(--glasrand)] motion-reduce:!transition-none"
        style={{
          top: blok.boven,
          bottom: blok.onder,
          opacity: blok.zichtbaar ? 1 : 0,
          transition: `top ${blok.omlaag ? TRAAG : SNEL}, bottom ${blok.omlaag ? SNEL : TRAAG}, opacity .2s`,
        }}
      />
      {groepen.map((g, i) => (
        <section
          key={g.naam}
          aria-label={g.naam}
          className="relative rounded-[12px] px-1.5 py-1.5 transition-[background-color,opacity,transform] motion-reduce:!transition-none"
          style={{
            backgroundColor: gehoverd === g.naam ? "var(--vlak)" : "transparent",
            opacity: open ? 1 : 0,
            transform: open ? "none" : "translateX(-6px)",
            transitionDuration: "200ms, 260ms, 380ms",
            transitionTimingFunction: `ease, ease, ${ZACHT}`,
            transitionDelay: open ? `0ms, ${60 + i * 35}ms, ${60 + i * 35}ms` : "0ms, 0ms, 0ms",
          }}
        >
          {g.kruimel !== false && <p className="etiket px-2.5 pt-1 pb-1.5 relative z-[1]">{g.naam}</p>}
          <ul className="flex flex-col gap-px relative z-[1]">
            {g.links.map((l) => {
              const actief = isActief(pad, l.href);
              const n = tellers[l.href];
              return (
                <li key={l.href}>
                  <Link
                    href={l.href}
                    onClick={sluit}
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
        </section>
      ))}
    </div>
  );
}

export default function RailMenu({ pad, groepen, tellers, naam, email }: { pad: string; groepen: Groep[]; tellers: Tellers; naam: string; email: string }) {
  const [open, setOpen] = useState(false);
  const [gehoverd, setGehoverd] = useState<string | null>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const klok = useRef<ReturnType<typeof setTimeout> | null>(null);

  const wacht = (fn: () => void, ms: number) => {
    if (klok.current) clearTimeout(klok.current);
    klok.current = setTimeout(fn, ms);
  };
  const sluit = useCallback(() => {
    if (klok.current) clearTimeout(klok.current);
    setOpen(false);
    setGehoverd(null);
  }, []);

  useEffect(() => sluit(), [pad, sluit]);
  useEffect(() => () => void (klok.current && clearTimeout(klok.current)), []);
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        sluit();
        (document.activeElement as HTMLElement | null)?.blur();
      }
    };
    // Tablet zonder muis: tik ernaast sluit de kolom.
    const buiten = (e: PointerEvent) => !wrap.current?.contains(e.target as Node) && sluit();
    addEventListener("keydown", esc);
    addEventListener("pointerdown", buiten);
    return () => {
      removeEventListener("keydown", esc);
      removeEventListener("pointerdown", buiten);
    };
  }, [open, sluit]);

  const geenHover = () => typeof matchMedia !== "undefined" && matchMedia("(hover: none)").matches;
  const actieveGroep = groepen.find((g) => g.links.some((l) => isActief(pad, l.href)))?.naam;
  const railKnop = "relative grid place-items-center w-9 h-9 rounded-full transition-colors duration-200";

  return (
    <div className="hidden md:block md:sticky md:top-3 md:h-[calc(100dvh-24px)] py-2.5 pl-2.5 z-40">
      <div
        ref={wrap}
        className="relative h-full"
        onPointerEnter={(e) => e.pointerType === "mouse" && wacht(() => setOpen(true), OPEN_NA)}
        onPointerLeave={(e) => e.pointerType === "mouse" && wacht(sluit, DICHT_NA)}
        onFocus={() => setOpen(true)}
        onBlur={(e) => !wrap.current?.contains(e.relatedTarget as Node) && sluit()}
      >
        {/* De rail */}
        <nav aria-label="Hoofdgroepen" className="relative z-[2] h-full w-[50px] rounded-full bg-[var(--rail)] text-[var(--rail-stil)] flex flex-col items-center gap-1 py-3 shadow-[0_8px_24px_-10px_rgba(0,0,0,.45)]">
          <Link href="/" onClick={sluit} className="grid place-items-center w-9 h-9 mb-2" aria-label="Overzicht">
            <Teken grootte={22} />
          </Link>
          <button type="button" onClick={openZoekpalet} title="Zoeken (⌘K)" aria-label="Zoeken" className={`${railKnop} mb-2 hover:text-[var(--rail-tekst)] hover:bg-[rgba(233,231,221,.07)]`}>
            <Icoon naam="zoek" className="w-[18px] h-[18px]" />
          </button>
          {groepen.map((g) => {
            const actief = actieveGroep === g.naam;
            const zweeft = open && gehoverd === g.naam;
            return (
              <Link
                key={g.naam}
                href={g.links[0].href}
                aria-label={g.naam === "Start" ? "Overzicht" : g.naam}
                aria-current={actief ? "true" : undefined}
                onPointerEnter={() => setGehoverd(g.naam)}
                onFocus={() => setGehoverd(g.naam)}
                onClick={(e) => {
                  if (geenHover() && !open) {
                    e.preventDefault();
                    setGehoverd(g.naam);
                    setOpen(true);
                  } else sluit();
                }}
                className={`${railKnop} ${actief ? "bg-[rgba(233,231,221,.14)] text-limoen" : zweeft ? "bg-[rgba(233,231,221,.08)] text-[var(--rail-tekst)]" : "hover:text-[var(--rail-tekst)]"}`}
              >
                <Icoon naam={g.icoon} className="w-[18px] h-[18px]" />
              </Link>
            );
          })}
          <div className="mt-auto flex flex-col items-center gap-1.5">
            <ThemaKnop className={`${railKnop} hover:text-[var(--rail-tekst)] hover:bg-[rgba(233,231,221,.07)]`} />
            <Link
              href="/account"
              onClick={sluit}
              title="Account"
              aria-label={`Account van ${naam}`}
              className="grid place-items-center w-9 h-9 rounded-full bg-[rgba(233,231,221,.12)] text-[11.5px] font-semibold text-[var(--rail-tekst)] hover:bg-limoen hover:text-[#14140e] transition-colors"
            >
              {initialen(naam)}
            </Link>
          </div>
        </nav>

        {/* De brede kolom die openschuift. De linkerpadding is een brug: de muis mag de spleet oversteken. */}
        <div
          className="absolute left-full top-0 h-full pl-2"
          style={{
            pointerEvents: open ? "auto" : "none",
            visibility: open ? "visible" : "hidden",
            transition: open ? "visibility 0s" : "visibility 0s linear 360ms",
          }}
          inert={!open}
        >
          <nav
            aria-label="Hoofdmenu"
            className="h-full w-[264px] flex flex-col gap-4 overflow-y-auto overscroll-contain rounded-[18px] bg-[var(--zwevend)] backdrop-blur-xl border border-[var(--glasrand)] shadow-[var(--schaduw-frame),var(--schaduw)] px-2 py-3 origin-left motion-reduce:!transition-[opacity]"
            style={{
              opacity: open ? 1 : 0,
              transform: open ? "translateX(0) scale(1)" : "translateX(-14px) scale(.985)",
              transition: `opacity ${open ? "180ms" : "200ms"} ease, transform ${open ? "380ms" : "260ms"} ${ZACHT}`,
            }}
          >
            <div className="flex items-center gap-2.5 px-2.5 pt-1">
              <span className="min-w-0 leading-tight">
                <span className="block text-[13.5px] font-semibold">Specified</span>
                <span className="block text-[11.5px] text-[var(--zwak)] truncate">Beheer van de website</span>
              </span>
            </div>

            <button
              type="button"
              onClick={() => {
                sluit();
                openZoekpalet();
              }}
              className="mx-1.5 flex items-center gap-2 h-9 px-2.5 rounded-[9px] bg-[var(--veld)] border border-[var(--glasrand)] text-[13px] text-[var(--zwak)] hover:border-[var(--streep)] transition-colors"
            >
              <Icoon naam="zoek" className="w-4 h-4" />
              <span className="flex-1 text-left">Zoeken</span>
              <kbd className="font-mono text-[10.5px] px-1.5 py-0.5 rounded-[5px] bg-[var(--vlak)] border border-[var(--lijn)]">⌘K</kbd>
            </button>

            <Lijst pad={pad} groepen={groepen} tellers={tellers} gehoverd={gehoverd} open={open} sluit={sluit} />

            <div className="mt-auto mx-1.5 flex items-center gap-2.5 p-2 rounded-[12px] border border-[var(--lijn)]">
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
        </div>
      </div>
    </div>
  );
}
