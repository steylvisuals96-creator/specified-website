import RolCijfer from "@/components/RolCijfer";
import { verschilTekst } from "@/lib/statistiek/reken";

/** Eén kerncijfer met het verschil tegenover de vorige periode (geen kleur alleen: ook pijl en tekst). */
export default function Kerncijfer({
  label,
  waarde,
  vorig,
  vorigeNaam,
  hint,
  i = 0,
}: {
  label: string;
  waarde: number;
  vorig: number;
  vorigeNaam: string;
  hint?: string;
  i?: number;
}) {
  const v = verschilTekst(waarde, vorig);
  const pijl = v.richting === "op" ? "↑" : v.richting === "neer" ? "↓" : "";
  return (
    <div
      className="paneel opkomst min-w-0"
      style={{ "--i": i } as React.CSSProperties}
    >
      <p className="text-[13px] text-[var(--stil)]">{label}</p>
      <p className="cijfer-groot text-[clamp(2.75rem,5vw,3.5rem)] mt-2">
        <RolCijfer waarde={waarde} na={120 + i * 40} />
      </p>
      <p className="mt-2 flex flex-wrap items-center gap-1.5 text-[12.5px] text-[var(--stil)]">
        {waarde === 0 && vorig === 0 ? (
          <span>Ook 0 in {vorigeNaam}</span>
        ) : (
          <>
            <span
              className="label"
              data-toon={v.richting === "op" ? "goed" : undefined}
            >
              {pijl && <span aria-hidden="true">{pijl} </span>}
              {v.tekst}
            </span>
            <span>tegenover {vorigeNaam}</span>
          </>
        )}
      </p>
      {hint && <p className="mt-1.5 text-[12px] text-[var(--zwak)]">{hint}</p>}
    </div>
  );
}
