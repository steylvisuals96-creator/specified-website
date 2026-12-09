import { RESEND_STATUS, type LeadMailstatus } from "@/lib/lead-mailstatus";
import Link from "next/link";
import { BijlageFormulier, ContactmomentFormulier } from "./LeadDossierFormulieren";
import LeadOutlook from "./LeadOutlook";
import VerwijderKnop from "./VerwijderKnop";
import { stelWhatsAppIn, verwijderContactmoment, verwijderLeadBijlage } from "@/lib/acties/lead-dossier";
import { KANALEN, RICHTINGEN, type Contactmoment, type Bijlage } from "@/lib/lead-dossier";
import { leadDatum } from "@/lib/leads";

type Props = {
  id: string;
  naam: string;
  email: string | null;
  outlook: boolean;
  toegang: boolean;
  whatsappBeschikbaar: boolean;
  whatsappActief: boolean;
  upload: boolean;
  bijlagen: Bijlage[] | null;
  contacten: Contactmoment[] | null;
  mailstatus: LeadMailstatus[] | null;
  cv: string | null;
};

export default function LeadDossier({ id, naam, email, outlook, toegang, whatsappBeschikbaar, whatsappActief, upload, bijlagen, contacten, mailstatus, cv }: Props) {
  return (
    <>
      <section id="contactverkeer" className="paneel scroll-mt-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
          <h2 className="text-3xl">Contactverkeer</h2>
          {toegang && <Link className="tekstknop text-sm" href="/leads/outlook">Outlook instellen</Link>}
        </div>

        {!toegang ? <p className="stil text-sm">Log in met tweestapsverificatie om het contactverkeer te openen.</p> : (
          <>
            <div className="pb-4 mb-4 border-b border-[var(--lijn)]">
              <h3 className="text-sm font-semibold mb-3">Formuliermails</h3>
              {mailstatus === null ? (
                <p className="veld-fout text-sm" role="alert">De mailstatus kon niet worden geladen.</p>
              ) : mailstatus.length === 0 ? (
                <p className="stil text-sm">Voor dit contact is nog geen mailstatus geregistreerd.</p>
              ) : (
                <ul className="space-y-3">
                  {mailstatus.map((mail) => {
                    const status = RESEND_STATUS[mail.status];
                    return (
                      <li key={`${mail.mail_id}:${mail.ontvanger}`} className="flex flex-wrap items-start justify-between gap-2 text-sm">
                        <div className="min-w-0">
                          <p className="font-medium">{mail.soort === "melding" ? "Interne melding" : "Bevestiging aan bezoeker"}</p>
                          <p className="stil break-all">{mail.ontvanger}</p>
                        </div>
                        <div className="space-y-1">
                          <span className="label" data-toon={status.toon}>{status.label}</span>
                          <p className="stil text-xs">{leadDatum(mail.bijgewerkt)}</p>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
            {email && outlook && (
              <div className="pb-4 mb-4 border-b border-[var(--lijn)]">
                <h3 className="text-sm font-semibold mb-3">Outlook</h3>
                <LeadOutlook key={`${id}:${email}`} id={id} />
              </div>
            )}
            {email && !outlook && (
              <p className="stil text-sm mb-4">Outlook is nog niet ingesteld. Je kan e-mails zelf toevoegen of als .eml bewaren bij de bijlagen.</p>
            )}
            {!email && <p className="stil text-sm mb-4">Voeg een e-mailadres toe aan de lead om Outlook-mails te kunnen vinden.</p>}
            {contacten === null
              ? <p className="veld-fout" role="alert">De contactmomenten konden niet geladen worden.</p>
              : contacten.length === 0
                ? <p className="stil text-sm">Nog geen handmatig toegevoegde contactmomenten.</p>
                : (
                  <ol className="divide-y divide-[var(--lijn)]">
                    {contacten.map((contact) => (
                      <li key={contact.id} className="py-3 first:pt-0">
                        <details>
                          <summary className="cursor-pointer break-words text-sm">
                            <strong>{contact.onderwerp || KANALEN[contact.kanaal]}</strong>
                            <span className="stil block text-xs mt-1">
                              {KANALEN[contact.kanaal]}{contact.richting !== "gesprek" && ` · ${RICHTINGEN[contact.richting]}`} · {contact.auteur_naam} · <time dateTime={contact.op}>{new Intl.DateTimeFormat("nl-BE", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(contact.op))}</time>
                            </span>
                          </summary>
                          <p className="whitespace-pre-wrap break-words text-sm my-3">{contact.tekst}</p>
                          <VerwijderKnop actie={verwijderContactmoment.bind(null, id)} id={contact.id} wat="dit contactmoment" label="Contactmoment verwijderen" />
                        </details>
                      </li>
                    ))}
                  </ol>
                )}
            <details className="mt-4">
              <summary className="tekstknop">Contactmoment toevoegen</summary>
              <ContactmomentFormulier id={id} naam={naam} />
            </details>
            {(whatsappBeschikbaar || whatsappActief) && (
              <form action={stelWhatsAppIn.bind(null, id, !whatsappActief)}
                className="mt-4 pt-4 border-t border-[var(--lijn)] flex flex-wrap items-center justify-between gap-2">
                <p className="stil text-sm">WhatsApp-knop {whatsappActief ? "ingeschakeld" : "uitgeschakeld"}</p>
                <button className="tekstknop text-sm">{whatsappActief ? "Uitschakelen" : "Inschakelen"}</button>
              </form>
            )}
          </>
        )}
      </section>

      <section id="bijlagen" className="paneel scroll-mt-6">
        <h2 className="text-3xl mb-4">Bijlagen</h2>
        {cv !== null && <a href={`/leads/${id}/cv`} className="tekstknop break-words block mb-3">Cv downloaden{cv ? ` (${cv})` : ""}</a>}
        {!toegang ? <p className="stil text-sm">Log in met tweestapsverificatie om extra bijlagen te openen.</p> : (
          <>
            {bijlagen === null
              ? <p className="veld-fout" role="alert">De bijlagen konden niet geladen worden.</p>
              : bijlagen.length === 0
                ? <p className="stil text-sm">{cv === null ? "Nog geen bijlagen." : "Nog geen andere bijlagen."}</p>
                : (
                  <ul className="divide-y divide-[var(--lijn)]">
                    {bijlagen.map((bestand) => (
                      <li key={bestand.id} className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0">
                        <div className="min-w-0">
                          <a href={`/leads/${id}/bijlagen/${bestand.id}`} className="tekstknop break-words text-sm">{bestand.naam}</a>
                          <p className="stil text-xs mt-1">{Math.max(1, Math.round(bestand.bytes / 1024))} kB · {bestand.auteur_naam} · {leadDatum(bestand.aangemaakt)}</p>
                        </div>
                        <VerwijderKnop actie={verwijderLeadBijlage.bind(null, id)} id={bestand.id} wat={bestand.naam} label="Bijlage verwijderen" />
                      </li>
                    ))}
                  </ul>
                )}
            {upload ? (
              <details className="mt-4">
                <summary className="tekstknop">Bijlage toevoegen</summary>
                <BijlageFormulier id={id} />
              </details>
            ) : <p className="stil text-sm mt-2">Bijlagenopslag is momenteel niet beschikbaar.</p>}
          </>
        )}
      </section>
    </>
  );
}
