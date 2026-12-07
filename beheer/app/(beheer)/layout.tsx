import Nav, { type Tellers } from "@/components/Nav";
import Paginawissel from "@/components/Paginawissel";
import Zoekpalet, { type ZoekItem } from "@/components/Zoekpalet";
import { isBeheerder, vereisSessie } from "@/lib/sessie";
import { supabaseServer } from "@/lib/supabase/server";

type Tel = PromiseLike<{ count: number | null; error: unknown }>;

/** Tellers naast het menu en de inhoud voor het zoekpalet. Lukt iets niet, dan blijft het leeg. */
async function gegevens(beheerder: boolean): Promise<{ tellers: Tellers; zoek: ZoekItem[] }> {
  const sb = await supabaseServer();
  const tel = async (q: Tel) => {
    const { count, error } = await q;
    return error ? undefined : (count ?? undefined);
  };
  const leeg = Promise.resolve({ count: null, error: null, data: null });
  const [vacatures, concepten, revisies, vac, blog, rev, nieuweLeads, leadLijst] = await Promise.all([
    tel(sb.from("vacatures").select("id", { count: "exact", head: true }).eq("zichtbaar", true).eq("status", "actief")),
    tel(sb.from("blog").select("id", { count: "exact", head: true }).eq("status", "concept")),
    // De beheerder werkt de open opmerkingen af; de klant kijkt na wat klaar is.
    tel(sb.from("revisies").select("id", { count: "exact", head: true }).in("status", beheerder ? ["open"] : ["nakijken"])),
    sb.from("vacatures").select("id, titel, status").order("aangemaakt", { ascending: false }).limit(60),
    sb.from("blog").select("id, titel, status").order("publicatiedatum", { ascending: false }).limit(60),
    sb.from("revisies").select("id, titel, status").neq("status", "afgerond").order("aangemaakt", { ascending: false }).limit(40),
    // Leads zijn persoonsgegevens: alleen voor beheerders (RLS weigert de rest ook).
    beheerder ? tel(sb.from("leads").select("id", { count: "exact", head: true }).eq("fase", "nieuw")) : undefined,
    beheerder ? sb.from("leads").select("id, naam, bedrijf, fase").order("gewijzigd", { ascending: false }).limit(60) : leeg,
  ]);
  const zoek: ZoekItem[] = [
    ...((vac.data ?? []) as { id: string; titel: string; status: string }[]).map((v) => ({ soort: "Vacature" as const, titel: v.titel, href: `/vacatures/${v.id}`, extra: v.status })),
    ...((blog.data ?? []) as { id: string; titel: string; status: string }[]).map((a) => ({ soort: "Artikel" as const, titel: a.titel || "Naamloos artikel", href: `/blog/${a.id}`, extra: a.status })),
    ...((rev.data ?? []) as { id: string; titel: string; status: string }[]).map((r) => ({ soort: "Revisie" as const, titel: r.titel, href: `/revisies/${r.id}`, extra: r.status })),
    ...((leadLijst.data ?? []) as { id: string; naam: string; bedrijf: string | null; fase: string }[]).map((l) => ({ soort: "Lead" as const, titel: l.bedrijf ? `${l.naam}, ${l.bedrijf}` : l.naam, href: `/leads/${l.id}`, extra: l.fase })),
  ];
  return { tellers: { "/vacatures": vacatures, "/blog": concepten, "/revisies": revisies, "/leads": nieuweLeads || undefined }, zoek };
}

export default async function BeheerLayout({ children }: { children: React.ReactNode }) {
  const s = await vereisSessie({ ookZonderTweestap: true });
  const beheerder = isBeheerder(s);
  const { tellers, zoek } = s.tweestapNodig ? { tellers: {}, zoek: [] } : await gegevens(beheerder);
  return (
    <div className="min-h-dvh md:p-3">
      {/* Het app-venster: rail, menukolom en werkvlak. Geen overflow of transform hier (zie .frame). */}
      <div className="frame md:grid md:grid-cols-[62px_minmax(0,1fr)] md:min-h-[calc(100dvh-24px)]">
        <Nav naam={s.naam} email={s.email} beheerder={beheerder} tellers={tellers} />
        <main className="werkvlak min-w-0 w-full px-4 md:px-[clamp(1.5rem,3vw,2.5rem)] py-6 md:py-7 pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))]">
          <div className="max-w-[1320px]">
            <Paginawissel>{children}</Paginawissel>
          </div>
        </main>
      </div>
      <Zoekpalet beheerder={beheerder} items={zoek} />
      {/* Ruimte onder de tabbalk op de telefoon */}
      <div className="md:hidden h-[calc(5rem+env(safe-area-inset-bottom))]" aria-hidden="true" />
    </div>
  );
}
