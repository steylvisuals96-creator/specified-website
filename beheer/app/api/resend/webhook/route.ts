import { Webhook } from "svix";
import { uuidOfNull } from "@/lib/formulier";
import { RESEND_STATUS } from "@/lib/lead-mailstatus";
import { adminIngesteld, supabaseAdmin } from "@/lib/supabase/server";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const geheim = process.env.RESEND_WEBHOOK_GEHEIM;
  if (!geheim || !adminIngesteld()) return new Response(null, { status: 503 });

  const svixId = req.headers.get("svix-id");
  const svixTimestamp = req.headers.get("svix-timestamp");
  const svixSignature = req.headers.get("svix-signature");
  if (!svixId || !svixTimestamp || !svixSignature) return new Response(null, { status: 400 });

  let gebeurtenis: { type?: string; created_at?: string; data?: { email_id?: string; tags?: Record<string, string>; to?: unknown } };
  try {
    const tekst = await req.text();
    new Webhook(geheim).verify(tekst, {
      "svix-id": svixId, "svix-timestamp": svixTimestamp, "svix-signature": svixSignature,
    });
    gebeurtenis = JSON.parse(tekst) as typeof gebeurtenis;
  } catch {
    return new Response(null, { status: 400 });
  }

  const { type, created_at, data } = gebeurtenis ?? {};
  const status = type?.startsWith("email.") ? type.slice(6) : "";
  const lead = uuidOfNull(data?.tags?.specified_lead ?? "");
  const soort = data?.tags?.specified_mail;
  const mail = uuidOfNull(data?.email_id ?? "");
  const tijdstip = Date.parse(created_at ?? "");
  if (!lead || !mail || (soort !== "melding" && soort !== "bevestiging")
    || !Object.hasOwn(RESEND_STATUS, status) || !Number.isFinite(tijdstip) || !Array.isArray(data?.to)) {
    return new Response(null, { status: 200 });
  }
  const ontvangers = data.to.filter((adres): adres is string => typeof adres === "string"
    && adres.length <= 320 && /^[^\s@]+@[^\s@]+$/.test(adres));
  if (!ontvangers.length) return new Response(null, { status: 200 });

  const { error } = await supabaseAdmin({ timeout: 10_000 }).rpc("noteer_lead_mailstatus", {
    p_mail: mail, p_lead: lead, p_soort: soort, p_ontvangers: ontvangers, p_status: status,
    p_tijdstip: new Date(tijdstip).toISOString(),
  });
  if (!error) return new Response(null, { status: 200 });
  if (error.code === "23503") {
    // De mail kan voor de lead-aangifte aankomen. Een verwijderde lead hoeft geen herpoging meer.
    return new Response(null, { status: Date.now() - tijdstip < 15 * 60 * 1000 ? 503 : 200 });
  }
  console.error("[resend] mailstatus bewaren mislukt", error.code);
  return new Response(null, { status: 503 });
}
