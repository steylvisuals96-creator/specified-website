import Kruimel from "./Kruimel";

/**
 * Kop van elke pagina zoals in de dashboardkit: kruimelpad, compacte titel met
 * een korte uitleg eronder, en rechts de acties.
 */
export default function Paginakop({
  titel,
  accent,
  uitleg,
  terug,
  children,
}: {
  titel: string;
  /** Tweede deel van de titel, rustig getoond na een schuine streep. */
  accent?: string;
  uitleg?: React.ReactNode;
  terug?: { href: string; label: string };
  /** Niet meer gebruikt (was de maatlijn); blijft voor bestaande pagina's. */
  vul?: number;
  children?: React.ReactNode;
}) {
  return (
    <header className="mb-6 md:mb-7">
      <Kruimel terug={terug} />
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
        <div className="min-w-0">
          <h1 className="break-words opkomst">
            {titel}
            {accent && <span className="accent"> {accent}</span>}
          </h1>
          {uitleg && (
            <p className="opkomst stil text-[13.5px] mt-1.5 max-w-[72ch]" style={{ "--i": 1 } as React.CSSProperties}>
              {uitleg}
            </p>
          )}
        </div>
        {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
      </div>
    </header>
  );
}
