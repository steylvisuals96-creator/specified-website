import { NextResponse } from "next/server";
import { huidigeSessie, isBeheerder } from "@/lib/sessie";
import { supabaseServer } from "@/lib/supabase/server";
import { uuidOfNull } from "@/lib/formulier";
import { ondertekendeLink, r2Ingesteld } from "@/lib/r2";

/**
 * Cv van een kandidaat downloaden: alleen voor een ingelogde beheerder (en RLS
 * kijkt mee bij het opvragen van de sleutel). De link naar R2 is één minuut geldig.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const sessie = await huidigeSessie();
  if (!sessie || sessie.tweestapNodig || !isBeheerder(sessie)) return new NextResponse(null, { status: 403 });
  const id = uuidOfNull((await params).id);
  if (!id || !r2Ingesteld()) return new NextResponse(null, { status: 404 });
  const sb = await supabaseServer();
  const { data } = await sb.from("leads").select("cv_sleutel, cv_naam").eq("id", id).maybeSingle();
  if (!data?.cv_sleutel) return new NextResponse(null, { status: 404 });
  const link = await ondertekendeLink(data.cv_sleutel, 60, data.cv_naam ?? "cv");
  return NextResponse.redirect(link, { status: 302, headers: { "Cache-Control": "private, no-store" } });
}
