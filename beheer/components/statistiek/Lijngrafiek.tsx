"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Lijngrafiek in SVG: één reeks (bezoekers per dag), 2px lijn met een lichte vlakvulling,
 * haarlijnen als raster en een crosshair die naar de dichtstbijzijnde dag springt. De
 * tooltip toont alle waarden van die dag. Met de pijltjestoetsen loop je per dag; een
 * tabel voor schermlezers staat eronder. Geen grafiekbibliotheek (projectregel).
 */
export type Punt = {
  dag: string;
  waarde: number;
  extra?: { label: string; waarde: number }[];
};

const HOOGTE = 220;
const MARGE = { boven: 12, rechts: 12, onder: 26, links: 40 };

/** Ronde schaalwaarden: 0 en drie gelijke stappen tot boven het maximum. */
function schaal(max: number): number[] {
  if (max <= 0) return [0, 1];
  const ruw = max / 3;
  const macht = 10 ** Math.floor(Math.log10(ruw));
  // Tellingen: alleen gehele stappen (1, 2, 5, 10, 20 …), nooit 2,5 bezoeker.
  const stap = Math.max(
    1,
    [1, 2, 5, 10].map((f) => f * macht).find((s) => s >= ruw) ?? ruw,
  );
  return [0, stap, stap * 2, stap * 3];
}

const datumKort = (d: string) =>
  new Date(`${d}T12:00:00Z`).toLocaleDateString("nl-BE", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
const datumLang = (d: string) =>
  new Date(`${d}T12:00:00Z`).toLocaleDateString("nl-BE", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });
const getal = (n: number) => n.toLocaleString("nl-BE");

export default function Lijngrafiek({
  punten,
  naam,
  eenheid,
}: {
  punten: Punt[];
  naam: string;
  eenheid: string;
}) {
  const doos = useRef<HTMLDivElement>(null);
  const [breedte, setBreedte] = useState(0);
  const [actief, setActief] = useState<number | null>(null);

  useEffect(() => {
    const el = doos.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) =>
      setBreedte(Math.round(e.contentRect.width)),
    );
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const n = punten.length;
  const ticks = schaal(Math.max(0, ...punten.map((p) => p.waarde)));
  const top = ticks[ticks.length - 1];
  const binnenB = Math.max(0, breedte - MARGE.links - MARGE.rechts);
  const binnenH = HOOGTE - MARGE.boven - MARGE.onder;
  const x = (i: number) =>
    MARGE.links + (n <= 1 ? binnenB / 2 : (i / (n - 1)) * binnenB);
  const y = (v: number) => MARGE.boven + binnenH - (v / top) * binnenH;

  const lijn = punten
    .map(
      (p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.waarde).toFixed(1)}`,
    )
    .join("");
  const vlak = n
    ? `${lijn}L${x(n - 1).toFixed(1)},${y(0)}L${x(0).toFixed(1)},${y(0)}Z`
    : "";
  // Datums onder de as: begin, midden en einde (genoeg om je te oriënteren; de tooltip geeft elke dag).
  const asDagen =
    n > 2 ? [0, Math.floor((n - 1) / 2), n - 1] : punten.map((_, i) => i);

  const kies = (clientX: number) => {
    const r = doos.current?.getBoundingClientRect();
    if (!r || n === 0) return;
    const rel = clientX - r.left - MARGE.links;
    setActief(
      Math.min(
        n - 1,
        Math.max(0, Math.round(n <= 1 ? 0 : (rel / binnenB) * (n - 1))),
      ),
    );
  };
  const toets = (e: React.KeyboardEvent) => {
    if (!n) return;
    const nu = actief ?? n - 1;
    const naar =
      e.key === "ArrowLeft"
        ? nu - 1
        : e.key === "ArrowRight"
          ? nu + 1
          : e.key === "Home"
            ? 0
            : e.key === "End"
              ? n - 1
              : null;
    if (naar === null) return;
    e.preventDefault();
    setActief(Math.min(n - 1, Math.max(0, naar)));
  };

  const a = actief !== null ? punten[actief] : null;
  const tipLinks =
    actief !== null
      ? Math.min(Math.max(x(actief), 90), Math.max(90, breedte - 90))
      : 0;

  return (
    <figure className="min-w-0">
      <div
        ref={doos}
        className="relative outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] rounded-[var(--r)]"
        style={{ height: HOOGTE }}
        tabIndex={0}
        role="group"
        aria-roledescription="grafiek"
        aria-label={`${naam} per dag. Gebruik de pijltjestoetsen om per dag te lezen.`}
        onPointerMove={(e) => kies(e.clientX)}
        onPointerLeave={() => setActief(null)}
        onFocus={() => setActief((v) => v ?? (n ? n - 1 : null))}
        onBlur={() => setActief(null)}
        onKeyDown={toets}
      >
        {breedte > 0 && (
          <svg
            width={breedte}
            height={HOOGTE}
            className="block overflow-visible"
            aria-hidden="true"
          >
            {ticks.map((t) => (
              <g key={t}>
                <line
                  x1={MARGE.links}
                  x2={breedte - MARGE.rechts}
                  y1={y(t)}
                  y2={y(t)}
                  stroke="var(--lijn)"
                  strokeWidth={1}
                  shapeRendering="crispEdges"
                />
                <text
                  x={MARGE.links - 8}
                  y={y(t)}
                  dy="0.32em"
                  textAnchor="end"
                  className="cijfer"
                  fontSize={11}
                  fill="var(--zwak)"
                >
                  {t >= 10000 ? `${Math.round(t / 1000)}K` : getal(t)}
                </text>
              </g>
            ))}
            {asDagen.map((i) => (
              <text
                key={i}
                x={x(i)}
                y={HOOGTE - 6}
                textAnchor={
                  i === 0 && n > 1
                    ? "start"
                    : i === n - 1 && n > 1
                      ? "end"
                      : "middle"
                }
                fontSize={11}
                fill="var(--zwak)"
              >
                {datumKort(punten[i].dag)}
              </text>
            ))}
            <path d={vlak} fill="var(--accent)" fillOpacity={0.1} />
            <path
              d={lijn}
              fill="none"
              stroke="var(--accent)"
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            {n > 0 && actief === null && (
              <circle
                cx={x(n - 1)}
                cy={y(punten[n - 1].waarde)}
                r={4}
                fill="var(--accent)"
                stroke="var(--paneel-sterk)"
                strokeWidth={2}
              />
            )}
            {a && actief !== null && (
              <>
                <line
                  x1={x(actief)}
                  x2={x(actief)}
                  y1={MARGE.boven}
                  y2={y(0)}
                  stroke="var(--streep)"
                  strokeWidth={1}
                  shapeRendering="crispEdges"
                />
                <circle
                  cx={x(actief)}
                  cy={y(a.waarde)}
                  r={4.5}
                  fill="var(--accent)"
                  stroke="var(--paneel-sterk)"
                  strokeWidth={2}
                />
              </>
            )}
          </svg>
        )}
        {a && (
          <div
            className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 rounded-[var(--r)] border border-[var(--glasrand)] bg-[var(--zwevend)] px-3 py-2 shadow-[var(--schaduw-klein)] text-[12.5px] whitespace-nowrap"
            style={{ left: tipLinks }}
            aria-live="polite"
          >
            <p className="text-[var(--stil)]">{datumLang(a.dag)}</p>
            <p className="mt-1 flex items-center gap-2">
              <span
                className="inline-block h-0.5 w-3 rounded bg-[var(--accent)]"
                aria-hidden="true"
              />
              <strong className="cijfer text-[14px]">{getal(a.waarde)}</strong>{" "}
              {eenheid}
            </p>
            {a.extra?.map((e) => (
              <p key={e.label} className="text-[var(--stil)]">
                <span className="cijfer text-[var(--tekst)]">
                  {getal(e.waarde)}
                </span>{" "}
                {e.label}
              </p>
            ))}
          </div>
        )}
      </div>
      {/* sr-only op een omhullende div: een tabel zelf negeert de breedte van 1px en duwt de pagina breder. */}
      <div className="sr-only">
        <table>
          <caption>{naam} per dag</caption>
          <thead>
            <tr>
              <th scope="col">Dag</th>
              <th scope="col">{eenheid}</th>
              {punten[0]?.extra?.map((e) => (
                <th key={e.label} scope="col">
                  {e.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {punten.map((p) => (
              <tr key={p.dag}>
                <th scope="row">{datumLang(p.dag)}</th>
                <td>{p.waarde}</td>
                {p.extra?.map((e) => (
                  <td key={e.label}>{e.waarde}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  );
}
