import Nav, { type Tellers } from "@/components/Nav";
import Glans from "@/components/Glans";
import Paginawissel from "@/components/Paginawissel";
import { isBeheerder, vereisSessie } from "@/lib/sessie";
import { supabaseServer } from "@/lib/supabase/server";

/** Kleine tellers naast het menu, zoals in de dashboardkit. Lukt een telling niet, dan blijft het vakje leeg. */
async function tellers(beheerder: boolean): Promise<Tellers> {
  const sb = await supabaseServer();
  const tel = async (q: PromiseLike<{ count: number | null; error: unknown }>) => {
    const { count, error } = await q;
    return error ? undefined : (count ?? undefined);
  };
  const [vacatures, concepten, revisies] = await Promise.all([
    tel(sb.from("vacatures").select("id", { count: "exact", head: true }).eq("zichtbaar", true).eq("status", "actief")),
    tel(sb.from("blog").select("id", { count: "exact", head: true }).eq("status", "concept")),
    // De beheerder werkt de open opmerkingen af; de klant kijkt na wat klaar is.
    tel(sb.from("revisies").select("id", { count: "exact", head: true }).in("status", beheerder ? ["open"] : ["nakijken"])),
  ]);
  return { "/vacatures": vacatures, "/blog": concepten, "/revisies": revisies };
}

export default async function BeheerLayout({ children }: { children: React.ReactNode }) {
  const s = await vereisSessie({ ookZonderTweestap: true });
  const beheerder = isBeheerder(s);
  const tel = s.tweestapNodig ? {} : await tellers(beheerder);
  return (
    <div className="min-h-dvh md:grid md:grid-cols-[284px_minmax(0,1fr)]">
      <Nav naam={s.naam} email={s.email} beheerder={beheerder} tellers={tel} />
      <Glans />
      <main className="min-w-0 w-full max-w-[1280px] px-4 md:px-[clamp(1.5rem,3.5vw,3rem)] py-8 md:py-[clamp(1.75rem,4vh,3rem)] pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))]">
        <Paginawissel>{children}</Paginawissel>
      </main>
      {/* Ruimte onder de tabbalk op de telefoon */}
      <div className="md:hidden h-[calc(5rem+env(safe-area-inset-bottom))]" aria-hidden="true" />
    </div>
  );
}
