import type { Metadata } from "next";
import Paginakop from "@/components/Paginakop";
import { NieuweLead } from "@/components/LeadFormulieren";
import { vereisBeheerder } from "@/lib/sessie";
import { supabaseServer } from "@/lib/supabase/server";
import { isSoort } from "@/lib/leads";

export const metadata: Metadata = { title: "Nieuwe lead" };

export default async function NieuweLeadPagina({ searchParams }: { searchParams: Promise<{ soort?: string }> }) {
  const sessie = await vereisBeheerder();
  const { soort } = await searchParams;
  const sb = await supabaseServer();
  const { data } = await sb.from("profielen").select("id, naam").in("rol", ["creator", "beheerder"]).order("naam");
  const personen = (data ?? []).map((p) => ({ id: p.id as string, naam: (p.naam as string) || "Teamlid" }));
  return (
    <>
      <Paginakop titel="Nieuwe lead" accent="zelf toevoegen" uitleg="Na een telefoontje, een beurs of een doorverwijzing. Leads van de website komen vanzelf binnen." terug={{ href: `/leads?soort=${isSoort(soort) ? soort : "bedrijf"}`, label: "Leads" }} />
      <NieuweLead soort={isSoort(soort) ? soort : "bedrijf"} personen={personen} ik={sessie.id} />
    </>
  );
}
