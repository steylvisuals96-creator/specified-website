import type { Metadata } from "next";
import Link from "next/link";
import Paginakop from "@/components/Paginakop";
import LeadBord, { type BordLead } from "@/components/LeadBord";
import { vereisBeheerder } from "@/lib/sessie";
import { supabaseServer } from "@/lib/supabase/server";
import { FASEN, SOORTEN, isSoort, opvolgStand, type Soort } from "@/lib/leads";

export const metadata: Metadata = { title: "Leads" };

type Params = { soort?: string; opvolgen?: string; q?: string; weergave?: string; verwijderd?: string };

export default async function Leads({ searchParams }: { searchParams: Promise<Params> }) {
  await vereisBeheerder();
  const params = await searchParams;
  const soort: Soort = isSoort(params.soort) ? params.soort : "bedrijf";
  const alleenOpvolgen = params.opvolgen === "1";
  const alsLijst = params.weergave === "lijst";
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
  const nieuw = Object.fromEntries(tellers) as Record<Soort, number>;
  const href = (o: Partial<Record<keyof Params, string>>) => {
    const p = new URLSearchParams({ soort, ...(q && { q }), ...(alleenOpvolgen && { opvolgen: "1" }), ...(alsLijst && { weergave: "lijst" }), ...o });
    for (const [k, v] of [...p]) if (!v) p.delete(k);
    return `/leads?${p}`;
  };

  return (
    <>
      <Paginakop
        titel="Leads"
        accent="en contacten"
        uitleg="Volg aanvragen en sollicitaties op vanaf het eerste contact. Nieuwe aanvragen via de website verschijnen automatisch in Nieuw."
      >
        <Link href={`/leads/nieuw?soort=${soort}`} className="knop">
          Nieuwe lead
        </Link>
      </Paginakop>

      {params.verwijderd && (
        <p role="status" className="paneel mb-6 text-[var(--accent)]">
          De lead en het contactdossier zijn verwijderd.
        </p>
      )}

      <div className="lead-werkbalk flex flex-wrap items-center justify-between gap-4 mb-5">
        <nav className="segment" aria-label="Pipeline">
          {(Object.keys(SOORTEN) as Soort[]).map((s) => (
            <Link key={s} href={href({ soort: s, q: "", opvolgen: "" })} className="gap-1.5" aria-current={s === soort ? "page" : undefined}>
              {SOORTEN[s]}
              {nieuw[s] > 0 && (
                <span className="teller" data-toon="let-op" aria-label={`${nieuw[s]} nieuw`}>
                  {nieuw[s]}
                </span>
              )}
            </Link>
          ))}
        </nav>
        <div className="flex flex-wrap items-center gap-2.5">
          <form action="/leads" className="w-full sm:w-56" role="search">
            <input type="hidden" name="soort" value={soort} />
            {alleenOpvolgen && <input type="hidden" name="opvolgen" value="1" />}
            {alsLijst && <input type="hidden" name="weergave" value="lijst" />}
            <label htmlFor="lead-zoek" className="sr-only">
              Zoek op naam, bedrijf, e-mail of vacature
            </label>
            <input id="lead-zoek" name="q" defaultValue={q} className="invoer" placeholder={soort === "bedrijf" ? "Zoek bedrijfsleads…" : "Zoek kandidaten…"} type="search" />
          </form>
          <Link href={href({ opvolgen: alleenOpvolgen ? "" : "1" })} className={`knop ${alleenOpvolgen ? "knop-limoen" : "knop-stil"}`} aria-current={alleenOpvolgen ? "true" : undefined}>
            Op te volgen
            <span className="teller" data-toon={opTeVolgen.length ? "let-op" : undefined}>
              {opTeVolgen.length}
            </span>
          </Link>
          <nav className="segment" aria-label="Weergave">
            <Link href={href({ weergave: "" })} aria-current={!alsLijst ? "page" : undefined}>Bord</Link>
            <Link href={href({ weergave: "lijst" })} aria-current={alsLijst ? "page" : undefined}>Lijst</Link>
          </nav>
        </div>
      </div>

      {error ? (
        <p role="alert" className="paneel">
          De leads konden niet geladen worden. Vernieuw de pagina of probeer het later opnieuw.
        </p>
      ) : (
        <>
          {(q || alleenOpvolgen) && (
            <p className="stil mb-3 text-sm">
              {q ? `Zoekresultaten voor “${q}”.` : "Opvolging voor vandaag of eerder."}{" "}
              <Link className="tekstknop" href={href({ q: "", opvolgen: "" })}>Alles tonen</Link>
            </p>
          )}
          <LeadBord
            key={`${soort}-${q}-${alleenOpvolgen}`}
            soort={soort}
            fasen={FASEN[soort]}
            leads={alle}
            alsLijst={alsLijst}
            alleenOpvolgen={alleenOpvolgen}
            zoekt={Boolean(q)}
          />
          {(data?.length ?? 0) === 500 && <p className="stil mt-4 text-sm">De 500 laatst gewijzigde leads worden getoond. Zoek om oudere te vinden.</p>}
        </>
      )}
    </>
  );
}
