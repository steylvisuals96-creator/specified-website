import { NextResponse, type NextRequest } from "next/server";
import { huidigeSessie, isBeheerder } from "@/lib/sessie";
import { leesOutlookStand, OUTLOOK_COOKIE, OUTLOOK_PAD, outlookInstellingen, verbindOutlook } from "@/lib/outlook";
import { outlookAdres } from "@/lib/outlook-bericht";

export async function GET(req: NextRequest) {
  const afronden = (status: string) => {
    const antwoord = NextResponse.redirect(new URL(`${OUTLOOK_PAD}?status=${status}`, req.url), {
      headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
    });
    antwoord.cookies.set(OUTLOOK_COOKIE, "", { path: OUTLOOK_PAD, maxAge: 0 });
    return antwoord;
  };
  const sessie = await huidigeSessie();
  const cfg = outlookInstellingen();
  const email = outlookAdres(sessie?.email);
  if (!sessie?.tweestapAan || !isBeheerder(sessie) || !email || !cfg?.mailboxen.includes(email)) return afronden("ongeldig");

  const params = req.nextUrl.searchParams;
  const code = params.get("code");
  const stand = leesOutlookStand(cfg, req.cookies.get(OUTLOOK_COOKIE)?.value ?? "", params.get("state") ?? "", sessie.id);
  if (!stand || !code) return afronden("ongeldig");
  try {
    return afronden(await verbindOutlook(cfg, stand, code, email, sessie.naam) ? "gekoppeld" : "ander-account");
  } catch {
    return afronden("mislukt");
  }
}
