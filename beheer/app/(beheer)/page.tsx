import EngelsBijwerken from "@/components/EngelsBijwerken";
import OverzichtWeergave, { type Aandacht, type Logregel } from "@/components/OverzichtWeergave";
import { isBeheerder, vereisSessie } from "@/lib/sessie";
import { bezoekersDezeWeek } from "@/lib/statistiek/data";
import { periodeVan } from "@/lib/statistiek/periode";
import { artikels, ontbreekt, opDeSite, vacatures } from "@/lib/data";
import { STATUS as REVISIESTATUS } from "@/lib/revisies";
import { supabaseServer } from "@/lib/supabase/server";
import { vertaalSleutel } from "@/lib/vertaal/gateway";
import { achterstand } from "@/lib/vertaal/uitvoeren";

const TZ = "Europe/Brussels";
const DAGEN = 30;

// De knop "Engels bijwerken" vertaalt in één keer; dat mag even duren.
export const maxDuration = 300;

function groet() {
  const uur = Number(new Date().toLocaleString("nl-BE", { hour: "numeric", hour12: false, timeZone: TZ }));
  return uur < 12 ? "Goedemorgen" : uur < 18 ? "Goedemiddag" : "Goedenavond";
}

const dagSleutel = (d: Date) => d.toLocaleDateString("sv-SE", { timeZone: TZ });

export default async function Overzicht() {
  const s = await vereisSessie();
  const beheerder = isBeheerder(s);
  const sb = await supabaseServer();
  const sinds = new Date(Date.now() - (DAGEN - 1) * 86400000);
  sinds.setUTCHours(0, 0, 0, 0);

  const [vac, blog, rev, logRes, activiteitRes, profielenRes, achter, bezoekers] = await Promise.all([
    vacatures(),
    artikels(),
    sb
      .from("revisies")
      .select("id, titel, status")
      .in("status", beheerder ? ["open"] : ["nakijken"])
      .order("aangemaakt", { ascending: false })
      .limit(4),
    beheerder
      ? sb.from("wijzigingen").select("id, tabel, actie, titel, wanneer, door").not("door", "is", null).order("wanneer", { ascending: false }).limit(6)
      : Promise.resolve({ data: null }),
    beheerder
      ? sb.from("wijzigingen").select("wanneer").not("door", "is", null).gte("wanneer", sinds.toISOString()).limit(5000)
      : Promise.resolve({ data: null }),
    beheerder ? sb.from("profielen").select("id, naam") : Promise.resolve({ data: null }),
    // Alleen als het vertalen aanstaat.
    vertaalSleutel().then((s) => (s ? achterstand(sb, beheerder).catch(() => []) : [])),
    beheerder ? bezoekersDezeWeek(periodeVan("7d", new Date())).catch(() => null) : Promise.resolve(null),
  ]);

  const open = vac.filter((v) => opDeSite(v) && v.status === "actief");
  const onvolledig = open.filter((v) => ontbreekt(v).length > 0);
  const vandaag = new Date().toISOString().slice(0, 10);
  const online = blog.filter((a) => a.status === "gepubliceerd" && a.publicatiedatum <= vandaag);
  const concepten = blog.filter((a) => a.status === "concept");
  const log = (logRes.data ?? []) as Logregel[];
  const namen = new Map(((profielenRes.data ?? []) as { id: string; naam: string }[]).map((x) => [x.id, x.naam]));

  // Wijzigingen per dag (Belgische tijd), van oud naar nieuw. Alleen echte gegevens uit het logboek.
  const dagen = Array.from({ length: DAGEN }, (_, i) => new Date(sinds.getTime() + i * 86400000 + 12 * 3600000));
  const perDag = new Map<string, number>();
  for (const w of (activiteitRes.data ?? []) as { wanneer: string }[]) {
    const k = dagSleutel(new Date(w.wanneer));
    perDag.set(k, (perDag.get(k) ?? 0) + 1);
  }
  const staven = dagen.map((d) => ({ dag: d, n: perDag.get(dagSleutel(d)) ?? 0 }));

  const aandacht: Aandacht[] = [
    ...onvolledig.map((v) => ({ soort: "Vacature", titel: v.titel, reden: `Mist ${ontbreekt(v).join(", ")}`, href: `/vacatures/${v.id}`, actie: "Aanvullen" })),
    ...((rev.data ?? []) as { id: string; titel: string; status: keyof typeof REVISIESTATUS }[]).map((r) => ({
      soort: "Revisie",
      titel: r.titel,
      reden: REVISIESTATUS[r.status] ?? r.status,
      href: `/revisies/${r.id}`,
      actie: beheerder ? "Oppakken" : "Nakijken",
    })),
    ...concepten.map((a) => ({ soort: "Artikel", titel: a.titel || "Naamloos artikel", reden: "Concept, nog niet online", href: `/blog/${a.id}`, actie: "Afwerken" })),
  ];


  return (
    <>
    <EngelsBijwerken aantal={achter.length} />
    <OverzichtWeergave
      naam={s.naam}
      groet={groet()}
      beheerder={beheerder}
      bezoekersWeek={bezoekers}
      dagenTerug={DAGEN}
      open={open}
      onvolledig={onvolledig.length}
      online={online.length}
      concepten={concepten.length}
      blog={blog}
      aandacht={aandacht}
      staven={staven}
      log={log}
      namen={namen}
    />
    </>
  );
}
