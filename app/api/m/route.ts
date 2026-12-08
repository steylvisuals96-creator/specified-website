import { after } from "next/server";
import { BEHEER_URL } from "@/lib/beheer";

/**
 * Ontvangt een melding van de eigen meting (components/Meting.tsx) en stuurt ze na het
 * antwoord door naar het beheer (/api/meting), dat de bezoekerscode van de dag berekent
 * en bewaart. IP-adres en user agent gaan alleen mee voor die code; niets wordt hier bewaard.
 */
export const runtime = "nodejs";

const MAX_BYTES = 2048;
const leeg = (status = 204) => new Response(null, { status });

export async function POST(req: Request) {
  const host = (req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? "").toLowerCase();
  const origin = req.headers.get("origin");
  let originHost = "";
  try {
    originHost = origin ? new URL(origin).host.toLowerCase() : "";
  } catch {
    /* ongeldige origin */
  }
  if (!host || originHost !== host) return leeg(403);

  const ruw = await req.text();
  if (ruw.length > MAX_BYTES) return leeg(400);
  let melding: unknown;
  try {
    melding = JSON.parse(ruw);
  } catch {
    return leeg(400);
  }

  const geheim = process.env.METING_GEHEIM;
  if (!geheim || !BEHEER_URL) return leeg();
  const body = JSON.stringify({
    melding,
    ip: (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim(),
    ua: req.headers.get("user-agent") ?? "",
    host: host.replace(/:\d+$/, ""),
    land: req.headers.get("x-vercel-ip-country") ?? null,
  });
  after(async () => {
    try {
      await fetch(`${BEHEER_URL}/api/meting`, {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${geheim}` },
        body,
        signal: AbortSignal.timeout(5000),
      });
    } catch (e) {
      console.error("meting doorsturen", e instanceof Error ? e.message : e);
    }
  });
  return leeg();
}
