import { NextResponse } from "next/server";
import { huidigeSessie, isBeheerder } from "@/lib/sessie";
import { OUTLOOK_COOKIE, OUTLOOK_PAD, outlookInstellingen, startOutlook } from "@/lib/outlook";
import { outlookAdres } from "@/lib/outlook-bericht";

export async function GET(req: Request) {
  if (req.headers.get("sec-fetch-site") !== "same-origin") return NextResponse.redirect(new URL(OUTLOOK_PAD, req.url));
  const sessie = await huidigeSessie();
  const cfg = outlookInstellingen();
  const email = outlookAdres(sessie?.email);
  if (!sessie?.tweestapAan || !isBeheerder(sessie) || !email || !cfg?.mailboxen.includes(email)) {
    return NextResponse.redirect(new URL(OUTLOOK_PAD, req.url));
  }
  const { url, cookie } = startOutlook(cfg, sessie.id, email);
  const antwoord = NextResponse.redirect(url, { headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
  antwoord.cookies.set(OUTLOOK_COOKIE, cookie, {
    httpOnly: true, secure: cfg.terug.startsWith("https:"), sameSite: "lax", maxAge: 600, path: OUTLOOK_PAD,
  });
  return antwoord;
}
