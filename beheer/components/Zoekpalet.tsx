"use client";

// Zoekpalet (⌘K of Ctrl+K, of het zoekveld in de menukolom): spring naar een pagina, een vacature,
// een artikel of een revisie, of start iets nieuws. Pijltjes kiezen, Enter opent, Escape sluit.
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { groepenVoor } from "@/lib/menu";
import Icoon from "./Iconen";

export type ZoekItem = { soort: "Vacature" | "Artikel" | "Revisie" | "Lead"; titel: string; href: string; extra?: string };

const OPEN = "zoekpalet-open";
export const openZoekpalet = () => dispatchEvent(new Event(OPEN));

const plat = (t: string) =>
  t
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

type Regel = { groep: string; titel: string; href: string; extra?: string; icoon: Parameters<typeof Icoon>[0]["naam"] };

export default function Zoekpalet({ beheerder, items }: { beheerder: boolean; items: ZoekItem[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [vraag, setVraag] = useState("");
  const [keuze, setKeuze] = useState(0);
  const veld = useRef<HTMLInputElement>(null);
  const lijst = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const toets = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    const openen = () => setOpen(true);
    addEventListener("keydown", toets);
    addEventListener(OPEN, openen);
    return () => {
      removeEventListener("keydown", toets);
      removeEventListener(OPEN, openen);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    setVraag("");
    setKeuze(0);
    const t = setTimeout(() => veld.current?.focus(), 10);
    document.documentElement.style.overflow = "hidden";
    return () => {
      clearTimeout(t);
      document.documentElement.style.overflow = "";
    };
  }, [open]);

  const regels = useMemo<Regel[]>(() => {
    const paginas: Regel[] = groepenVoor(beheerder).flatMap((g) => g.links.map((l) => ({ groep: "Pagina's", titel: l.label, href: l.href, extra: g.naam === "Start" ? undefined : g.naam, icoon: l.icoon })));
    const acties: Regel[] = [
      { groep: "Nieuw", titel: "Nieuwe vacature", href: "/vacatures/nieuw", icoon: "plus" },
      { groep: "Nieuw", titel: "Nieuw artikel", href: "/blog/nieuw", icoon: "plus" },
      { groep: "Nieuw", titel: "Nieuwe revisie", href: "/revisies/nieuw", icoon: "plus" },
      ...(beheerder ? [{ groep: "Nieuw", titel: "Nieuwe lead", href: "/leads/nieuw", icoon: "plus" as const }] : []),
    ];
    const icoon = { Vacature: "vacatures", Artikel: "blog", Revisie: "revisies", Lead: "leads" } as const;
    const inhoud: Regel[] = items.map((i) => ({ groep: `${i.soort}s`, titel: i.titel, href: i.href, extra: i.extra, icoon: icoon[i.soort] }));
    const q = plat(vraag.trim());
    const alles = [...paginas, ...acties, ...inhoud];
    if (!q) return [...paginas.slice(0, 6), ...acties, ...inhoud.slice(0, 5)];
    return alles.filter((r) => plat(`${r.titel} ${r.extra ?? ""}`).includes(q)).slice(0, 30);
  }, [vraag, items, beheerder]);

  useEffect(() => setKeuze(0), [vraag]);
  useEffect(() => {
    lijst.current?.querySelector<HTMLElement>(`[data-index="${keuze}"]`)?.scrollIntoView({ block: "nearest" });
  }, [keuze]);

  if (!open) return null;

  const ga = (r: Regel | undefined) => {
    if (!r) return;
    setOpen(false);
    router.push(r.href);
  };

  let vorigeGroep = "";
  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-start justify-center px-4 pt-[12vh]" role="presentation">
      <div className="absolute inset-0 bg-[var(--overlay)] backdrop-blur-[2px]" onClick={() => setOpen(false)} aria-hidden="true" />
      <div role="dialog" aria-modal="true" aria-label="Zoeken" className="relative w-full max-w-[580px] rounded-[16px] bg-[var(--zwevend)] border border-[var(--glasrand)] shadow-[var(--schaduw-frame),var(--schaduw)] overflow-hidden">
        <div className="flex items-center gap-2.5 px-4 border-b border-[var(--lijn)]">
          <Icoon naam="zoek" className="w-[18px] h-[18px] text-[var(--zwak)]" />
          <input
            ref={veld}
            value={vraag}
            onChange={(e) => setVraag(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setKeuze((k) => Math.min(regels.length - 1, k + 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setKeuze((k) => Math.max(0, k - 1));
              } else if (e.key === "Enter") {
                e.preventDefault();
                ga(regels[keuze]);
              } else if (e.key === "Escape") {
                setOpen(false);
              }
            }}
            placeholder="Zoek een pagina, vacature, artikel of revisie"
            aria-label="Zoeken"
            aria-controls="zoek-resultaten"
            aria-activedescendant={regels[keuze] ? `zoek-${keuze}` : undefined}
            className="zoekveld flex-1 h-12 bg-transparent text-[14.5px] placeholder:text-[var(--zwak)]"
          />
          <kbd className="font-mono text-[10.5px] px-1.5 py-0.5 rounded-[5px] bg-[var(--vlak)] border border-[var(--lijn)] text-[var(--zwak)]">esc</kbd>
        </div>
        <ul ref={lijst} id="zoek-resultaten" role="listbox" className="max-h-[52vh] overflow-y-auto p-2">
          {regels.length === 0 && <li className="px-3 py-6 text-center text-[13px] text-[var(--zwak)]">Niets gevonden voor &ldquo;{vraag}&rdquo;.</li>}
          {regels.map((r, i) => {
            const kop = r.groep !== vorigeGroep ? r.groep : null;
            vorigeGroep = r.groep;
            return (
              <li key={`${r.href}-${i}`} role="presentation">
                {kop && <p className="etiket px-3 pt-3 pb-1.5">{kop}</p>}
                <button
                  type="button"
                  id={`zoek-${i}`}
                  role="option"
                  aria-selected={i === keuze}
                  data-index={i}
                  onMouseMove={() => setKeuze(i)}
                  onClick={() => ga(r)}
                  className={`w-full flex items-center gap-3 px-3 py-2 rounded-[8px] text-left text-[13.5px] ${i === keuze ? "bg-[var(--vlak)] text-[var(--tekst)]" : "text-[var(--stil)]"}`}
                >
                  <Icoon naam={r.icoon} className="w-4 h-4 text-[var(--zwak)]" />
                  <span className="flex-1 min-w-0 truncate">{r.titel}</span>
                  {r.extra && <span className="text-[12px] text-[var(--zwak)] truncate max-w-[40%]">{r.extra}</span>}
                </button>
              </li>
            );
          })}
        </ul>
        <div className="flex items-center gap-4 px-4 py-2.5 border-t border-[var(--lijn)] text-[11.5px] text-[var(--zwak)]">
          <span>
            <kbd className="font-mono">↑↓</kbd> kiezen
          </span>
          <span>
            <kbd className="font-mono">enter</kbd> openen
          </span>
        </div>
      </div>
    </div>,
    document.body,
  );
}
