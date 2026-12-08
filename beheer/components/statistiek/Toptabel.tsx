/**
 * Toplijst als tabel: naam, bezoekers en weergaven, met een dunne balk die het aandeel
 * van de grootste toont. De eerste tien staan open, de rest achter "Toon alles".
 */
export type Toprij = { sleutel: string; bezoekers: number; weergaven: number };

export default function Toptabel({
  titel,
  rijen,
  naam = (s) => s,
  leeg = "Nog niets gemeten in deze periode.",
  kolom = "Bezoekers",
  i = 0,
}: {
  titel: string;
  rijen: Toprij[];
  naam?: (sleutel: string) => string;
  leeg?: string;
  kolom?: string;
  i?: number;
}) {
  const hoogste = Math.max(1, ...rijen.map((r) => r.bezoekers));
  const regel = (r: Toprij) => (
    <tr key={r.sleutel} className="border-t border-[var(--lijn)]">
      <th scope="row" className="py-2 pr-3 text-left font-normal min-w-0">
        <span className="block truncate max-w-[34ch]" title={naam(r.sleutel)}>
          {naam(r.sleutel)}
        </span>
        <span
          className="mt-1.5 block h-1 rounded-full bg-[var(--vlak)]"
          aria-hidden="true"
        >
          <span
            className="block h-1 rounded-full bg-[var(--accent)]"
            style={{ width: `${Math.max(2, (r.bezoekers / hoogste) * 100)}%` }}
          />
        </span>
      </th>
      <td className="py-2 pl-3 text-right cijfer align-top">
        {r.bezoekers.toLocaleString("nl-BE")}
      </td>
      <td className="py-2 pl-3 text-right cijfer align-top text-[var(--stil)]">
        {r.weergaven.toLocaleString("nl-BE")}
      </td>
    </tr>
  );
  return (
    <section
      className="paneel opkomst min-w-0"
      style={{ "--i": i } as React.CSSProperties}
      aria-label={titel}
    >
      <h2 className="etiket mb-3">{titel}</h2>
      {rijen.length === 0 ? (
        <p className="text-sm text-[var(--stil)]">{leeg}</p>
      ) : (
        <table className="w-full text-[13.5px] table-fixed">
          <colgroup>
            <col />
            <col className="w-[5.5rem]" />
            <col className="w-[5.5rem]" />
          </colgroup>
          <thead>
            <tr className="text-[12px] text-[var(--zwak)]">
              <th scope="col" className="pb-2 text-left font-normal">
                <span className="sr-only">{titel}</span>
              </th>
              <th scope="col" className="pb-2 text-right font-normal">
                {kolom}
              </th>
              <th scope="col" className="pb-2 text-right font-normal">
                Weergaven
              </th>
            </tr>
          </thead>
          <tbody>{rijen.slice(0, 10).map(regel)}</tbody>
        </table>
      )}
      {rijen.length > 10 && (
        <details className="mt-2">
          <summary className="tekstknop">Toon alle {rijen.length}</summary>
          <table className="w-full text-[13.5px] table-fixed mt-2">
            <caption className="sr-only">{titel}, vanaf plaats 11</caption>
            <colgroup>
              <col />
              <col className="w-[5.5rem]" />
              <col className="w-[5.5rem]" />
            </colgroup>
            <tbody>{rijen.slice(10).map(regel)}</tbody>
          </table>
        </details>
      )}
    </section>
  );
}
