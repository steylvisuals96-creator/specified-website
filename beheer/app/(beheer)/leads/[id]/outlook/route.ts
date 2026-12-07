import { huidigeSessie, isBeheerder } from "@/lib/sessie";
import { supabaseServer } from "@/lib/supabase/server";
import { uuidOfNull } from "@/lib/formulier";
import { outlookInstellingen, outlookBerichten } from "@/lib/outlook";
import { outlookAdres } from "@/lib/outlook-bericht";

const headers = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const sessie = await huidigeSessie();
  if (!sessie?.tweestapAan || !isBeheerder(sessie)) return new Response(null, { status: 403, headers });
  const id = uuidOfNull((await params).id);
  if (!id) return new Response(null, { status: 404, headers });
  const cfg = outlookInstellingen();
  if (!cfg) return new Response(null, { status: 503, headers });
  const sb = await supabaseServer();
  const { data, error } = await sb.from("leads").select("email").eq("id", id).maybeSingle();
  if (error) return new Response(null, { status: 503, headers });
  if (!data) return new Response(null, { status: 404, headers });
  const email = outlookAdres(data.email);
  if (!email) return new Response(null, { status: 422, headers });
  try {
    const mails = await outlookBerichten(cfg, email, sessie.id);
    const ongewijzigd = await sb.from("leads").select("id").eq("id", id).eq("email", data.email).maybeSingle();
    if (ongewijzigd.error || !ongewijzigd.data) return new Response(null, { status: 409, headers });
    return Response.json(mails, { headers });
  } catch {
    return new Response(null, { status: 503, headers });
  }
}
