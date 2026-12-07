import type { Metadata } from "next";
import Link from "next/link";
import Paginakop from "@/components/Paginakop";
import LeadBord, { type BordLead } from "@/components/LeadBord";
import { vereisBeheerder } from "@/lib/sessie";
import { supabaseServer } from "@/lib/supabase/server";
import { FASEN, SOORTEN, isSoort, opvolgStand, type Soort } from "@/lib/leads";

export const metadata: Metadata = { title: "Leads" };

type Params = { soort?: string; opvolgen?: string; q?: string; verwijderd?: string };

export default async function Leads({ searchParams }: { searchParams: Promise<Params> }) {
  await vereisBeheerder();
  const params = await searchParams;
  const soort: Soort = isSoort(params.soort) ? params.soort : "bedrijf";
  const alleenOpvolgen = params.opvolgen === "1";
  const q = (params.q ?? "").trim().slice(0, 80);
  const sb = await supabaseServer();

  let query = sb
    .from("leads")
    .select("id, naam, bedrijf, vacature, bron, fase, opvolgen_op, opvolg_actie, cv_sleutel, aangemaakt, gewijzigd, eigenaar")
    .eq("soort", soort)
    .order("gewijzigd", { ascending: false })
    .limit(500);
  if (q) {
    const veilig = q.replace(/[%_,()*\\]/g, " ");
    query = query.or(`naam.ilike.%${veilig}%,bedrijf.ilike.%${veilig}%,email.ilike.%${veilig}%,vacature.ilike.%${veilig}%`);
  }
  const [{ data, error }, { data: profielen }, tellers] = await Promise.all([
    query,
    sb.from("profielen").select("id, naam"),
    Promise.all(
      (Object.keys(SOORTEN) as Soort[]).map(async (s) => {
        const { count } = await sb.from("leads").select("id", { count: "exact", head: true }).eq("soort", s).eq("fase", "nieuw");
        return [s, count ?? 0] as const;
      }),
    ),
  ]);
  const namen = new Map((profielen ?? []).map((p) => [p.id as string, (p.naam as string) || ""]));
  const alle: BordLead[] = (data ?? []).map((l) => ({
    id: l.id,
    naam: l.naam,
    onder: soort === "bedrijf" ? l.bedrijf : l.vacature,
    bron: l.bron,
    fase: l.fase,
    opvolgenOp: l.opvolgen_op,
    opvolgActie: l.opvolg_actie,
    cv: Boolean(l.cv_sleutel),
    aangemaakt: l.aangemaakt,
    eigenaar: l.eigenaar ? namen.get(l.eigenaar) || null : null,
  }));
  const opTeVolgen = alle.filter((l) => {
    const st = opvolgStand(l.opvolgenOp, l.fase);
    return st === "achterstallig" || st === "vandaag";
  });
  const getoond = alleenOpvolgen ? opTeVolgen : alle;
  const nieuw = Object.fromEntries(tellers) as Record<Soort, number>;
  const href = (o: Partial<Record<keyof Params, string>>) => {
    const p = new URLSearchParams({ soort, ...(q && { q }), ...(alleenOpvolgen && { opvolgen: "1" }), ...o });
    for (const [k, v] of [...p]) if (!v) p.delete(k);
    return `/leads?${p}`;
  };

  return (
    <>
      <Paginakop
        titel="Leads"
        accent="en contacten"
        uitleg="Aanvragen en sollicitaties van de website komen hier vanzelf binnen, naast de mail. Sleep een kaart naar een andere fase of kies de fase op de kaart."
      >
        <Link href={`/leads/nieuw?soort=${soort}`} className="knop">
          Nieuwe lead
        </Link>
      </Paginakop>

      {params.verwijderd && (
        <p role="status" className="paneel mb-6 text-[var(--accent)]">
          De lead is verwijderd, met notities en cv.
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
        <nav className="segment" aria-label="Pipeline">
          {(Object.keys(SOORTEN) as Soort[]).map((s) => (
            <Link key={s} href={`/leads?soort=${s}`} className="gap-1.5" aria-current={s === soort ? "page" : undefined}>
              {SOORTEN[s]}
              {nieuw[s] > 0 && (
                <span className="teller" data-toon="let-op" aria-label={`${nieuw[s]} nieuw`}>
                  {nieuw[s]}
                </span>
              )}
            </Link>
          ))}
        </nav>
        <div className="flex flex-wrap items-center gap-3">
          <form action="/leads" className="flex items-center gap-2" role="search">
            <input type="hidden" name="soort" value={soort} />
            {alleenOpvolgen && <input type="hidden" name="opvolgen" value="1" />}
            <label htmlFor="lead-zoek" className="sr-only">
              Zoek op naam, bedrijf, e-mail of vacature
            </label>
            <input id="lead-zoek" name="q" defaultValue={q} className="invoer min-w-[220px]" placeholder="Zoek op naam, bedrijf…" type="search" />
          </form>
          <Link href={href({ opvolgen: alleenOpvolgen ? "" : "1" })} className={`knop ${alleenOpvolgen ? "knop-limoen" : "knop-stil"}`} aria-pressed={alleenOpvolgen}>
            Op te volgen
            <span className="teller" data-toon={opTeVolgen.length ? "let-op" : undefined}>
              {opTeVolgen.length}
            </span>
          </Link>
        </div>
      </div>

      {error ? (
        <p role="alert" className="paneel">
          De leads konden niet geladen worden. Vernieuw de pagina of probeer het later opnieuw.
        </p>
      ) : !alle.length && !q ? (
        <section className="paneel">
          <h2 className="text-3xl mb-3">Nog geen {soort === "bedrijf" ? "bedrijfsleads" : "kandidaten"}</h2>
          <p className="stil max-w-[65ch]">
            {soort === "bedrijf"
              ? "Zodra een bedrijf het contactformulier of een aanvraag voor een consultant invult, verschijnt het hier in de kolom Nieuw. Je kunt ook zelf een lead toevoegen, bijvoorbeeld na een telefoontje of beurs."
              : "Zodra iemand solliciteert op de website, verschijnt de kandidaat hier met het cv. Je kunt ook zelf een kandidaat toevoegen."}
          </p>
        </section>
      ) : (
        <>
          {(q || alleenOpvolgen) && (
            <p className="stil mb-4 text-sm">
              {getoond.length} {getoond.length === 1 ? "lead" : "leads"} {alleenOpvolgen ? "om vandaag of eerder op te volgen" : ""}
              {q ? ` voor “${q}”` : ""}.{" "}
              <Link className="tekstknop" href={`/leads?soort=${soort}`}>
                Alles tonen
              </Link>
            </p>
          )}
          <LeadBord key={`${soort}-${q}-${alleenOpvolgen}`} soort={soort} fasen={FASEN[soort]} leads={getoond} />
          {(data?.length ?? 0) === 500 && <p className="stil mt-4 text-sm">De 500 laatst gewijzigde leads worden getoond. Zoek om oudere te vinden.</p>}
        </>
      )}
    </>
  );
}
