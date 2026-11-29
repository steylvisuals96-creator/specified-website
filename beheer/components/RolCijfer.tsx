/**
 * Een getal dat cijfer per cijfer omhoog rolt als de pagina binnenkomt (zie .cijfer-rol in
 * globals.css). Puur CSS: zonder JavaScript of met weinig beweging staat het getal er gewoon.
 */
export default function RolCijfer({ waarde, na = 60 }: { waarde: number; na?: number }) {
  return (
    <>
      <span className="sr-only">{waarde}</span>
      <span aria-hidden="true" className="cijfer-masker">
        {String(waarde)
          .split("")
          .map((c, i) => (
            <span key={i} className="cijfer-rol" style={{ "--i": i, "--na": `${na}ms` } as React.CSSProperties}>
              {c}
            </span>
          ))}
      </span>
    </>
  );
}
