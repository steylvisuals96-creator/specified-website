import { NextResponse } from "next/server";

// Altijd live checken, nooit cachen
export const dynamic = "force-dynamic";

async function check(url: string, headers: Record<string, string> = {}, timeoutMs = 8000): Promise<boolean> {
  try {
    const res = await fetch(url, { cache: "no-store", headers, signal: AbortSignal.timeout(timeoutMs) });
    return res.ok;
  } catch {
    return false;
  }
}

/**
 * Gezondheidscheck voor de uptime-monitor: staat de site en bereikt ze de bron
 * van haar inhoud (Supabase)? Raakt de database, zodat het gratis
 * Supabase-project niet na 7 dagen pauzeert.
 */
export async function GET() {
  // Eigen duur in Server-Timing: de uptimecontrole in Supabase (pg_net) meet zelf geen tijd.
  const begin = performance.now();
  const basis = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const sleutel = { apikey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "" };
  const [vacatures, homepage] = await Promise.all([
    check(`${basis}/rest/v1/vacatures?select=id&limit=1`, sleutel),
    check(`${basis}/rest/v1/pagina_inhoud?select=sleutel&limit=1`, sleutel),
  ]);
  const checks = { website: true, supabase_vacatures: vacatures, supabase_homepage: homepage };

  const healthy = Object.values(checks).every(Boolean);
  return NextResponse.json(
    { status: healthy ? "ok" : "degraded", timestamp: new Date().toISOString(), checks },
    { status: healthy ? 200 : 503, headers: { "Server-Timing": `health;dur=${Math.round(performance.now() - begin)}` } },
  );
}
