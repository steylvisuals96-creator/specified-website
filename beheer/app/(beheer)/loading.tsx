// Verschijnt meteen bij elke klik terwijl de server de pagina klaarmaakt: dezelfde opbouw als het overzicht, als skelet.
export default function Laden() {
  return (
    <div aria-busy="true" aria-label="Pagina laden" className="laden">
      <div className="h-[clamp(2.75rem,6vw,4.5rem)] w-[min(380px,70%)] bg-[var(--vlak)]" />
      <div className="h-[9px] mt-[18px] border-x border-[var(--streep)]" />
      <div className="grid gap-4 mt-10 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
        <div className="glas h-72 p-7 flex flex-col gap-4">
          <div className="h-3 w-48 bg-[var(--vlak)]" />
          <div className="h-16 w-28 bg-[var(--vlak)]" />
          <div className="mt-auto flex items-end gap-[3px] h-20">
            {Array.from({ length: 30 }, (_, i) => (
              <span key={i} className="flex-1 bg-[var(--vlak)]" style={{ height: `${20 + ((i * 37) % 70)}%` }} />
            ))}
          </div>
        </div>
        <div className="glas h-72" />
        <div className="glas h-64" />
        <div className="glas h-64" />
      </div>
      <span className="sr-only">Laden</span>
    </div>
  );
}
