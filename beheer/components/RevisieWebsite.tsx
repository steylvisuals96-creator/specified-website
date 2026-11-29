"use client";

import Link from "next/link";
import { useActionState, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { plaatsRevisie, plaatsRevisies } from "@/lib/acties/revisies";
import { BREEDTES, PRIORITEIT, STATUS, paginaSleutel, revisieDatum, type RevisiePunt } from "@/lib/revisies";
import { LEEG } from "@/lib/formulier";

export type WebsiteRevisie = {
  id: string;
  titel: string;
  beschrijving: string;
  pagina: string;
  status: keyof typeof STATUS;
  prioriteit: keyof typeof PRIORITEIT;
  auteur_naam: string;
  aangemaakt: string;
  breedte: number | null;
  punt_x: number | null;
  punt_y: number | null;
  anker: string | null;
  anker_x: number | null;
  anker_y: number | null;
  doel_tekst: string | null;
};

type Modus = "opmerken" | "bladeren";
type Concept = { punt: RevisiePunt; pad: string };

/**
 * Opmerkingen plaatsen op de echte website. Links de site in een frame, rechts
 * de opmerkingen van de pagina die je bekijkt.
 *
 * - Opmerken: klik ergens op de site, schrijf erbij wat er moet veranderen. De plek
 *   wordt bewaard als speld met een nummer.
 * - Bladeren: de site werkt gewoon, om naar een andere pagina te gaan.
 *
 * De website vangt de klik zelf op (components/RevisieModus.tsx en
 * lib/revisie-overlay.ts op de website); het frame is van een ander domein.
 */
export default function RevisieWebsite({
  websiteUrl,
  startPad,
  startBreedte,
  startActief,
  revisies,
  laadFout,
  naam,
  versie,
}: {
  websiteUrl: string;
  startPad: string;
  startBreedte: number | null;
  startActief: string | null;
  revisies: WebsiteRevisie[];
  laadFout: boolean;
  naam: string;
  versie: string;
}) {
  const router = useRouter();
  const origin = useMemo(() => new URL(websiteUrl).origin, [websiteUrl]);
  const frame = useRef<HTMLIFrameElement>(null);
  const doos = useRef<HTMLDivElement>(null);
  const [maat, setMaat] = useState({ w: 0, h: 0 });
  const [breedte, setBreedte] = useState<number>(() => {
    if (!startBreedte) return BREEDTES[0].px;
    return BREEDTES.reduce((best, b) => (Math.abs(b.px - startBreedte) < Math.abs(best - startBreedte) ? b.px : best), BREEDTES[0].px as number);
  });
  const [modus, setModus] = useState<Modus>("opmerken");
  const [pad, setPad] = useState(paginaSleutel(startPad));
  // Een unieke parameter (van de server, dus gelijk bij het hydrateren): altijd vers
  // ophalen, nooit een oude kopie met andere beveiligingsheaders.
  const [src, setSrc] = useState<string | null>(() => {
    const url = new URL(startPad, websiteUrl);
    url.searchParams.set("v", versie);
    return url.toString();
  });
  const [geladen, setGeladen] = useState(false);
  const [klaar, setKlaar] = useState(false);
  const [traag, setTraag] = useState(false);
  const [concept, setConcept] = useState<Concept | null>(null);
  const [actief, setActief] = useState<string | null>(startActief);
  const [afgerond, setAfgerond] = useState(false);
  // Het revisietabblad (de website op ware grootte, met een opslaanbalk) en de pagina die het toont.
  const venster = useRef<Window | null>(null);
  const [vensterPad, setVensterPad] = useState<string | null>(null);
  const vensterAntwoord = useRef(() => {});

  // Nummers per pagina, op volgorde van aanmaken: een speld houdt haar nummer.
  const perPagina = useMemo(() => {
    const m = new Map<string, (WebsiteRevisie & { nr: number })[]>();
    for (const r of revisies) {
      const k = paginaSleutel(r.pagina);
      const lijst = m.get(k) ?? [];
      lijst.push({ ...r, nr: lijst.length + 1 });
      m.set(k, lijst);
    }
    return m;
  }, [revisies]);
  const hier = useMemo(() => (perPagina.get(pad) ?? []).filter((r) => afgerond || r.status !== "afgerond" || r.id === actief), [perPagina, pad, afgerond, actief]);
  const gekozen = hier.find((r) => r.id === actief) ?? null;
  const anderePaginas = useMemo(
    () =>
      Array.from(perPagina.entries())
        .map(([p, l]) => [p, l.filter((r) => r.status !== "afgerond").length] as const)
        .filter(([p, n]) => p !== pad && n > 0)
        .sort((a, b) => b[1] - a[1]),
    [perPagina, pad],
  );

  useLayoutEffect(() => {
    const d = doos.current;
    if (!d) return;
    // Op een telefoon meteen de mobiele breedte, tenzij een opmerking een andere vraagt.
    let gekozenBreedte = !!startBreedte;
    const meet = () => {
      setMaat({ w: d.clientWidth, h: d.clientHeight });
      if (!gekozenBreedte && d.clientWidth > 0) {
        gekozenBreedte = true;
        if (d.clientWidth < 560) setBreedte(BREEDTES[2].px);
      }
    };
    const ro = new ResizeObserver(meet);
    ro.observe(d);
    return () => ro.disconnect();
  }, [startBreedte]);

  const laad = (p: string) => {
    const url = new URL(p, websiteUrl);
    url.searchParams.set("v", Date.now().toString(36));
    setSrc(url.toString());
    setPad(paginaSleutel(p));
    setGeladen(false);
    setKlaar(false);
    setTraag(false);
    setConcept(null);
  };
  useEffect(() => {
    if (klaar || !src) return;
    const t = setTimeout(() => setTraag(true), 12000);
    return () => clearTimeout(t);
  }, [klaar, src]);

  // Berichten van de website: klaar (met het pad), een aangeklikte plek, of een speld.
  useEffect(() => {
    const ontvang = (e: MessageEvent) => {
      if (e.origin !== origin) return;
      const d = e.data as Record<string, unknown> | null;
      if (d?.type !== "specified-revisie") return;
      // Het revisietabblad. Ook na het herladen van het beheer: het tabblad meldt zich elke
      // paar seconden, en wie van de website komt en niet het frame is, is dat tabblad.
      if (d.venster === true && e.source && e.source !== frame.current?.contentWindow) {
        venster.current = e.source as Window;
        if (typeof d.pad === "string" && d.pad.startsWith("/")) setVensterPad(paginaSleutel(d.pad.slice(0, 600)));
        if (d.hallo) vensterAntwoord.current();
        if (Array.isArray(d.opslaan)) {
          const bron = e.source as Window;
          void plaatsRevisies(d.opslaan)
            .catch(() => ({ opgeslagen: [] as string[], fout: "Opslaan mislukt. Probeer opnieuw." }))
            .then((resultaat) => {
              bron.postMessage({ type: "specified-revisie", venster: true, resultaat }, origin);
              if (resultaat.opgeslagen.length) router.refresh();
            });
        }
        return;
      }
      if (e.source !== frame.current?.contentWindow) return;
      if (d.klaar && typeof d.pad === "string" && d.pad.startsWith("/")) {
        const nieuw = paginaSleutel(d.pad.slice(0, 600));
        setPad((oud) => {
          if (oud !== nieuw) {
            setConcept(null);
            setActief(null);
          }
          return nieuw;
        });
        setKlaar(true);
      }
      if (d.punt && typeof d.punt === "object" && typeof d.pad === "string") {
        const p = d.punt as Record<string, unknown>;
        const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
        const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : null);
        const breedteW = num(p.breedte);
        const x = num(p.punt_x);
        const y = num(p.punt_y);
        if (breedteW === null || x === null || y === null) return;
        setActief(null);
        setConcept({
          pad: d.pad.slice(0, 600),
          punt: { breedte: breedteW, punt_x: x, punt_y: y, anker: str(p.anker, 300), anker_x: num(p.anker_x), anker_y: num(p.anker_y), doel_tekst: str(p.doel_tekst, 300) },
        });
      }
      if (typeof d.open === "string") {
        setConcept(null);
        setActief(d.open.slice(0, 64));
      }
    };
    addEventListener("message", ontvang);
    return () => removeEventListener("message", ontvang);
  }, [origin, router]);

  // Antwoord aan het revisietabblad: wie er werkt en de opmerkingen van zijn pagina.
  useEffect(() => {
    const stuur = () => {
      const w = venster.current;
      if (!w || w.closed || !vensterPad) return;
      const pins = (perPagina.get(vensterPad) ?? [])
        .filter((r) => r.status !== "afgerond")
        .map((r) => ({ id: r.id, nr: String(r.nr), titel: r.titel, beschrijving: r.beschrijving, auteur: `${r.auteur_naam}, ${revisieDatum(r.aangemaakt)}`, status: r.status, anker: r.anker, anker_x: r.anker_x, anker_y: r.anker_y, punt_x: r.punt_x, punt_y: r.punt_y }));
      w.postMessage({ type: "specified-revisie", venster: true, naam, pad: vensterPad, pins }, origin);
    };
    vensterAntwoord.current = stuur;
    // Nieuwe gegevens (na opslaan) meteen doorsturen.
    stuur();
  }, [perPagina, vensterPad, naam, origin]);

  const openVenster = () => {
    const w = window.open(new URL(pad, websiteUrl).toString(), "specified-revisie");
    if (w) {
      venster.current = w;
      w.focus();
    }
  };

  // De website laadt de revisiestand pas als wij ons melden: blijven vragen tot ze antwoordt.
  const bericht = useMemo(
    () => ({
      type: "specified-revisie",
      modus,
      toon: actief,
      concept: !!concept,
      pins: hier.map((r) => ({ id: r.id, nr: String(r.nr), anker: r.anker, anker_x: r.anker_x, anker_y: r.anker_y, punt_x: r.punt_x, punt_y: r.punt_y, actief: r.id === actief, afgerond: r.status === "afgerond" })),
    }),
    [modus, actief, concept, hier],
  );
  useEffect(() => {
    if (!geladen) return;
    const stuur = () => frame.current?.contentWindow?.postMessage(bericht, origin);
    stuur();
    if (klaar) return;
    let n = 0;
    const t = setInterval(() => (++n > 60 ? clearInterval(t) : stuur()), 300);
    return () => clearInterval(t);
  }, [bericht, geladen, klaar, origin]);

  // Escape sluit het formulier of de gekozen opmerking.
  useEffect(() => {
    const toets = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (concept) setConcept(null);
      else if (actief) setActief(null);
    };
    addEventListener("keydown", toets);
    return () => removeEventListener("keydown", toets);
  }, [concept, actief]);

  const schaal = maat.w ? Math.min(1, maat.w / breedte) : 1;

  return (
    <div className="grid gap-5 lg:gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(300px,360px)] items-start">
      <div className="order-1 lg:order-none sticky z-10 top-[calc(env(safe-area-inset-top)+52px)] md:top-2 lg:top-6 h-[52dvh] lg:h-[calc(100dvh-3rem)] -mx-1 px-1 pb-2 lg:pb-0 bg-[var(--grond)] lg:bg-transparent flex flex-col">
        <div className="flex flex-wrap items-center gap-2 mb-3">
          <div role="group" aria-label="Wat doet een klik op de website?" className="flex gap-1 mr-auto">
            {(["opmerken", "bladeren"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setModus(m)}
                aria-pressed={modus === m}
                className={`chip !min-h-[34px] !text-[13px] ${modus === m ? "!border-[var(--accent)] !text-[var(--tekst)] !bg-[var(--limoen-zacht)]" : ""}`}
              >
                {m === "opmerken" ? "Opmerking plaatsen" : "Bladeren"}
              </button>
            ))}
          </div>
          <button type="button" onClick={openVenster} className="knop knop-klein">
            Openen in nieuw tabblad
          </button>
          {BREEDTES.map((b) => (
            <button
              key={b.naam}
              type="button"
              onClick={() => setBreedte(b.px)}
              aria-pressed={breedte === b.px}
              className={`chip !min-h-[30px] !text-[12.5px] ${breedte === b.px ? "!border-[var(--accent)] !text-[var(--tekst)] !bg-[var(--limoen-zacht)]" : ""}`}
            >
              {b.naam}
            </button>
          ))}
        </div>
        <div ref={doos} className="glas relative flex-1 min-h-[360px] overflow-hidden">
          {!klaar && (
            <div className={`absolute inset-0 grid place-items-center px-6 text-center ${traag ? "" : "laden"}`}>
              {traag ? (
                <div className="flex flex-col items-center gap-3 max-w-[360px]">
                  <p className="text-[14px]">De website laadt niet in de revisiestand.</p>
                  <p className="stil text-[13px]">Probeer opnieuw. Lukt het niet, gebruik dan het gewone formulier.</p>
                  <div className="flex flex-wrap justify-center gap-2">
                    <button type="button" className="knop knop-stil knop-klein" onClick={() => laad(pad)}>
                      Opnieuw laden
                    </button>
                    <Link className="knop knop-stil knop-klein" href={`/revisies/nieuw?pagina=${encodeURIComponent(pad)}`}>
                      Gewoon formulier
                    </Link>
                  </div>
                </div>
              ) : (
                <p className="stil text-[13px]">Website laden</p>
              )}
            </div>
          )}
          {src && (
            <iframe
              ref={frame}
              src={src}
              onLoad={() => {
                setGeladen(true);
                setKlaar(false);
              }}
              title="De website, klik om een opmerking te plaatsen"
              className="absolute top-0 border-0 bg-[#1e1e21] transition-opacity duration-300"
              style={{
                width: breedte,
                height: maat.h / schaal,
                transform: schaal < 1 ? `scale(${schaal})` : "none",
                transformOrigin: "top left",
                left: Math.max(0, (maat.w - breedte * schaal) / 2),
                opacity: klaar ? 1 : 0,
              }}
            />
          )}
        </div>
        <p className="stil text-[12.5px] mt-2" aria-live="polite">
          {modus === "opmerken" ? "Klik op de plek die moet veranderen." : "Klik door naar een andere pagina. Zet daarna Opmerking plaatsen weer aan."}
        </p>
      </div>

      <aside className="order-2 lg:order-none space-y-5 min-w-0 lg:sticky lg:top-6 lg:max-h-[calc(100dvh-3rem)] lg:overflow-y-auto">
        <div>
          <Link href="/revisies" className="tekstknop inline-block mb-3">
            Alle revisies
          </Link>
          <h1 className="text-[clamp(2rem,4vw,2.75rem)] leading-none mb-2">Opmerkingen</h1>
          <p className="stil text-sm break-all">
            Pagina <span className="text-[var(--tekst)]">{pad}</span>
          </p>
        </div>

        {vensterPad && (
          <p className="paneel text-sm" role="status">
            Het revisietabblad is open op <span className="break-all text-[var(--tekst)]">{vensterPad}</span>. Laat dit tabblad open: opmerkingen die je daar opslaat, worden via hier bewaard.
          </p>
        )}

        {laadFout && (
          <p role="alert" className="paneel text-sm">
            De bestaande opmerkingen konden niet geladen worden. Nieuwe plaatsen lukt wel; vernieuw straks de pagina.
          </p>
        )}

        {concept ? (
          <NieuweOpmerking key={`${concept.punt.punt_x}-${concept.punt.punt_y}`} concept={concept} naam={naam} onAnnuleer={() => setConcept(null)} onGeplaatst={(id) => {
            setConcept(null);
            setActief(id);
            router.refresh();
          }} />
        ) : gekozen ? (
          <section className="paneel space-y-3">
            <div className="flex items-center justify-between gap-3">
              <span className="grid place-items-center min-w-8 h-8 px-2 rounded-full bg-[var(--limoen)] text-[#1e1e21] font-bold text-sm">{gekozen.nr}</span>
              <span className="label" data-toon={gekozen.status === "afgerond" ? "goed" : "uit"}>{STATUS[gekozen.status]}</span>
            </div>
            <h2 className="font-sans! text-lg! leading-snug! font-medium! tracking-normal! break-words">{gekozen.titel}</h2>
            {gekozen.doel_tekst && <p className="stil text-sm border-l-2 border-[var(--lijn)] pl-3 break-words">“{gekozen.doel_tekst}”</p>}
            <p className="whitespace-pre-wrap break-words text-[15px]">{gekozen.beschrijving}</p>
            <p className="stil text-sm">
              {gekozen.auteur_naam}, {revisieDatum(gekozen.aangemaakt)}. Prioriteit {PRIORITEIT[gekozen.prioriteit].toLowerCase()}.
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <Link href={`/revisies/${gekozen.id}`} className="knop knop-klein">
                Reageren of opvolgen
              </Link>
              <button type="button" className="knop knop-stil knop-klein" onClick={() => setActief(null)}>
                Alle opmerkingen
              </button>
            </div>
          </section>
        ) : (
          <section className="paneel">
            <h2 className="text-2xl mb-4">Op deze pagina</h2>
            {!hier.length ? (
              <p className="stil text-sm">Nog geen opmerkingen hier. Klik op de website op wat er moet veranderen.</p>
            ) : (
              <ol className="divide-y divide-[var(--lijn)] -mx-2">
                {hier.map((r) => (
                  <li key={r.id}>
                    <button type="button" onClick={() => setActief(r.id)} className="w-full text-left flex gap-3 items-start px-2 py-3 hover:bg-[var(--paneel-sterk)] transition-colors">
                      <span className={`grid place-items-center shrink-0 min-w-7 h-7 px-1.5 rounded-full text-[#1e1e21] font-bold text-[12.5px] ${r.status === "afgerond" ? "bg-[#9a9a9f]" : "bg-[var(--limoen)]"}`}>{r.nr}</span>
                      <span className="min-w-0">
                        <span className="block break-words leading-snug">{r.titel}</span>
                        <span className="block stil text-[12.5px] mt-1">
                          {r.auteur_naam} · {STATUS[r.status]}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ol>
            )}
            <label className="flex items-center gap-2 mt-4 text-sm">
              <input type="checkbox" checked={afgerond} onChange={(e) => setAfgerond(e.target.checked)} /> Ook afgeronde tonen
            </label>
          </section>
        )}

        {anderePaginas.length > 0 && (
          <section className="paneel">
            <h2 className="text-2xl mb-3">Andere pagina&apos;s</h2>
            <ul className="space-y-1">
              {anderePaginas.slice(0, 12).map(([p, n]) => (
                <li key={p}>
                  <button type="button" className="tekstknop text-left break-all" onClick={() => laad(p)}>
                    {p} <span className="stil">({n} open)</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        <p className="stil text-[13px]">
          Liever zonder aanduiden? <Link className="tekstknop" href={`/revisies/nieuw?pagina=${encodeURIComponent(pad)}`}>Gebruik het formulier</Link>.
        </p>
      </aside>
    </div>
  );
}

function NieuweOpmerking({ concept, naam, onAnnuleer, onGeplaatst }: { concept: Concept; naam: string; onAnnuleer: () => void; onGeplaatst: (id: string) => void }) {
  const [staat, actie, bezig] = useActionState(plaatsRevisie, LEEG);
  const [tekst, setTekst] = useState("");
  const veld = useRef<HTMLTextAreaElement>(null);
  useEffect(() => veld.current?.focus({ preventScroll: true }), []);
  useEffect(() => {
    if (staat.ok && staat.id) onGeplaatst(staat.id);
    // Alleen reageren op een nieuw resultaat.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [staat]);
  const p = concept.punt;
  return (
    <form action={actie} className="paneel space-y-4">
      <h2 className="text-2xl">Nieuwe opmerking</h2>
      <input type="hidden" name="pagina" value={concept.pad} />
      {(["breedte", "punt_x", "punt_y", "anker", "anker_x", "anker_y", "doel_tekst"] as const).map((k) => (
        <input key={k} type="hidden" name={k} value={p[k] ?? ""} />
      ))}
      {p.doel_tekst && <p className="stil text-sm border-l-2 border-[var(--accent)] pl-3 break-words line-clamp-3">“{p.doel_tekst}”</p>}
      <div>
        <label htmlFor="opmerking" className="veld-label">
          Wat moet hier veranderen?
        </label>
        <textarea
          ref={veld}
          id="opmerking"
          name="beschrijving"
          value={tekst}
          onChange={(e) => setTekst(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) e.currentTarget.form?.requestSubmit();
          }}
          className="invoer min-h-32"
          rows={5}
          required
          maxLength={6000}
          placeholder="Bijvoorbeeld: deze knop is op mobiel te klein."
          aria-invalid={!!staat.velden?.beschrijving}
          aria-describedby={staat.velden?.beschrijving ? "opmerking-fout" : undefined}
        />
        {staat.velden?.beschrijving && (
          <p id="opmerking-fout" className="veld-fout">
            {staat.velden.beschrijving}
          </p>
        )}
      </div>
      <div>
        <label htmlFor="prioriteit" className="veld-label">
          Prioriteit
        </label>
        <select id="prioriteit" name="prioriteit" className="invoer" defaultValue="normaal">
          {Object.entries(PRIORITEIT).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
      </div>
      <p className="stil text-[12.5px]">Je plaatst dit als {naam}. De eerste regel wordt de titel.</p>
      {staat.melding && !staat.ok && (
        <p role="alert" className="veld-fout">
          {staat.melding}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="submit" className="knop" disabled={bezig || !tekst.trim()}>
          {bezig ? "Plaatsen…" : "Opmerking plaatsen"}
        </button>
        <button type="button" className="knop knop-stil" onClick={onAnnuleer}>
          Annuleren
        </button>
      </div>
    </form>
  );
}
