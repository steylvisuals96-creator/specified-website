// Skelet in dezelfde opbouw als de statistiekenpagina: kerncijfers, grafiek, tabellen.
export default function Laden() {
  return (
    <div aria-busy="true" aria-label="Statistieken laden" className="laden">
      <div className="h-[clamp(2.75rem,6vw,4.5rem)] w-[min(380px,70%)] bg-[var(--vlak)]" />
      <div className="h-8 w-72 mt-6 bg-[var(--vlak)] rounded-[11px]" />
      <div className="grid gap-4 mt-5 grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="glas h-36" />
        ))}
      </div>
      <div className="glas h-72 mt-4" />
      <div className="grid gap-4 mt-4 lg:grid-cols-2">
        <div className="glas h-64" />
        <div className="glas h-64" />
      </div>
      <span className="sr-only">Laden</span>
    </div>
  );
}
