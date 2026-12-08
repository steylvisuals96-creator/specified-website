import type { PerPipeline } from "@/lib/statistiek/reken";

/**
 * Leads per sleutel (bron, formulier, herkomst, kanaal of campagne), gesplitst in
 * bedrijven en kandidaten. De eerste tien staan open, de rest achter "Toon alles".
 */
export default function Leadtabel({
  titel,
  rijen,
  naam = (s) => s,
  leeg = "Nog geen leads in deze periode.",
  kolommen = ["Bedrijven", "Kandidaten"],
  i = 0,
}: {
  titel: string;
  rijen: PerPipeline[];
  naam?: (sleutel: string) => string;
  leeg?: string;
  kolommen?: [string, string];
  i?: number;
}) {
  const regel = (r: PerPipeline) => (
    <tr key={r.sleutel} className="border-t border-[var(--lijn)]">
      <th scope="row" className="py-2 pr-3 text-left font-normal min-w-0">
        <span className="block truncate" title={naam(r.sleutel)}>
          {naam(r.sleutel)}
        </span>
      </th>
      <td className="py-2 pl-3 text-right cijfer">{r.bedrijf.toLocaleString("nl-BE")}</td>
      <td className="py-2 pl-3 text-right cijfer">{r.kandidaat.toLocaleString("nl-BE")}</td>
    </tr>
  );
  const kop = (
    <colgroup>
      <col />
      <col className="w-[6.5rem]" />
      <col className="w-[6.5rem]" />
    </colgroup>
  );
  return (
    <section className="paneel opkomst min-w-0" style={{ "--i": i } as React.CSSProperties} aria-label={titel}>
      <h2 className="etiket mb-3">{titel}</h2>
      {rijen.length === 0 ? (
        <p className="text-sm text-[var(--stil)]">{leeg}</p>
      ) : (
        <table className="w-full text-[13.5px] table-fixed">
          {kop}
          <thead>
            <tr className="text-[12px] text-[var(--zwak)]">
              <th scope="col" className="pb-2 text-left font-normal">
                <span className="sr-only">{titel}</span>
              </th>
              <th scope="col" className="pb-2 text-right font-normal">
                {kolommen[0]}
              </th>
              <th scope="col" className="pb-2 text-right font-normal">
                {kolommen[1]}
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
            {kop}
            <tbody>{rijen.slice(10).map(regel)}</tbody>
          </table>
        </details>
      )}
    </section>
  );
}
