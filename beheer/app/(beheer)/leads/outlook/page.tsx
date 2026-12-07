import Paginakop from "@/components/Paginakop";
import VerwijderKnop from "@/components/VerwijderKnop";
import { ontkoppelOutlook } from "@/lib/acties/outlook";
import { outlookInstellingen } from "@/lib/outlook";
import { outlookAdres } from "@/lib/outlook-bericht";
import { vereisBeheerder } from "@/lib/sessie";
import { adminIngesteld, supabaseAdmin } from "@/lib/supabase/server";
import { leadDatum } from "@/lib/leads";

const MELDINGEN = {
  gekoppeld: "Je Outlook-mailbox is gekoppeld.",
  ontkoppeld: "Je Outlook-mailbox is ontkoppeld.",
  mislukt: "Outlook kon niet worden gekoppeld. Probeer opnieuw of vraag je beheerder om hulp.",
  "ander-account": "Kies de zakelijke mailbox die overeenkomt met je account in Specified-beheer.",
  ongeldig: "De koppeling is afgebroken of verlopen. Start opnieuw als je Outlook wil verbinden.",
  "niet-ontkoppeld": "Outlook kon niet worden ontkoppeld. Probeer het opnieuw.",
} as const;

export default async function OutlookInstellen({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const sessie = await vereisBeheerder();
  const cfg = outlookInstellingen();
  const email = outlookAdres(sessie.email);
  const kanKoppelen = sessie.tweestapAan && Boolean(email && cfg?.mailboxen.includes(email));
  const verbinding = sessie.tweestapAan && adminIngesteld()
    ? await supabaseAdmin().from("lead_outlook_accounts").select("email, gekoppeld").eq("gebruiker", sessie.id).maybeSingle()
    : null;
  const { status } = await searchParams;
  const melding = status && Object.hasOwn(MELDINGEN, status) ? MELDINGEN[status as keyof typeof MELDINGEN] : null;

  return (
    <>
      <Paginakop titel="Outlook" terug={{ href: "/leads", label: "Leads" }}
        uitleg="Verbind je zakelijke mailbox om ontvangen en verzonden e-mails bij de juiste lead te zien." />
      <section className="paneel max-w-2xl space-y-4">
        <h2 className="text-3xl">Jouw mailbox</h2>
        {melding && <p role="status" className="text-sm">{melding}</p>}
        {verbinding?.error && <p className="veld-fout" role="alert">De koppeling kon niet nagekeken worden.</p>}
        {verbinding?.data ? (
          <div className="space-y-4">
            <p className="text-sm break-words"><strong>{verbinding.data.email}</strong> · gekoppeld op {leadDatum(verbinding.data.gekoppeld)}</p>
            <p className="stil text-sm">Leadbeheerders zien mails met het exacte e-mailadres van de lead. Ontkoppel je mailbox om dit te stoppen.</p>
            <VerwijderKnop actie={ontkoppelOutlook} id={sessie.id} wat="je Outlook-koppeling in Specified-beheer" label="Outlook ontkoppelen" />
            {kanKoppelen && <a className="tekstknop block" href="/leads/outlook/start">Opnieuw verbinden</a>}
          </div>
        ) : !cfg ? (
          <p className="stil text-sm">De Microsoft 365-app is nog niet ingesteld voor Specified.</p>
        ) : !kanKoppelen ? (
          <p className="stil text-sm">Log in met een toegelaten Specified-adres en tweestapsverificatie om Outlook te verbinden.</p>
        ) : (
          <div className="space-y-4">
            <p className="stil text-sm">Door te verbinden maak je mails met het exacte e-mailadres van een lead zichtbaar voor leadbeheerders. De mails blijven in Outlook. Je kan de koppeling hier altijd verbreken.</p>
            <a className="knop" href="/leads/outlook/start">Outlook verbinden</a>
          </div>
        )}
      </section>
    </>
  );
}
