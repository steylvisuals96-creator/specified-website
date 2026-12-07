"use server";

import { redirect } from "next/navigation";
import { vereisBeheerder } from "../sessie";
import { adminIngesteld, supabaseAdmin } from "../supabase/server";
import { OUTLOOK_PAD } from "../outlook";

export async function ontkoppelOutlook(_fd: FormData) {
  const sessie = await vereisBeheerder();
  if (!sessie.tweestapAan || !adminIngesteld()) redirect(`${OUTLOOK_PAD}?status=niet-ontkoppeld`);
  const { error } = await supabaseAdmin().from("lead_outlook_accounts").delete().eq("gebruiker", sessie.id);
  redirect(`${OUTLOOK_PAD}?status=${error ? "niet-ontkoppeld" : "ontkoppeld"}`);
}
