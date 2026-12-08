/** Liggende staven met de waarde aan het einde; voor kleine lijsten zoals klikken. */
export type Staaf = { label: string; waarde: number };

export default function Staven({
  titel,
  staven,
  leeg = "Nog niets gemeten in deze periode.",
  i = 0,
}: {
  titel: string;
  staven: Staaf[];
  leeg?: string;
  i?: number;
}) {
  const hoogste = Math.max(1, ...staven.map((s) => s.waarde));
  return (
    <section
      className="paneel opkomst min-w-0"
      style={{ "--i": i } as React.CSSProperties}
      aria-label={titel}
    >
      <h2 className="etiket mb-3">{titel}</h2>
      {staven.length === 0 ? (
        <p className="text-sm text-[var(--stil)]">{leeg}</p>
      ) : (
        <dl className="space-y-3">
          {staven.map((s) => (
            <div key={s.label} className="min-w-0">
              <dt className="text-[13.5px] truncate">{s.label}</dt>
              <dd className="mt-1 flex items-center gap-2.5">
                <span
                  className="h-2 rounded-r-[4px] bg-[var(--accent)]"
                  style={{
                    width: `${Math.max(1, (s.waarde / hoogste) * 85)}%`,
                  }}
                  aria-hidden="true"
                />
                <span className="cijfer text-[13px]">
                  {s.waarde.toLocaleString("nl-BE")}
                </span>
              </dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}
