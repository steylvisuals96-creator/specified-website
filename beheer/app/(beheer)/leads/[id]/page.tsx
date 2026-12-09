import type { Metadata } from "next";
import { notFound } from "next/navigation";
import LeadDossier from "@/components/LeadDossier";
import Paginakop from "@/components/Paginakop";
import VerwijderKnop from "@/components/VerwijderKnop";
import { LeadGegevens, LeadNotitie, LeadOpvolgen } from "@/components/LeadFormulieren";
import { trekToestemmingIn, verwijderLead } from "@/lib/acties/leads";
import { vereisBeheerder } from "@/lib/sessie";
import { outlookInstellingen } from "@/lib/outlook";
import { outlookAdres } from "@/lib/outlook-bericht";
import { whatsappLink } from "@/lib/lead-dossier";
import { r2Ingesteld } from "@/lib/r2";
import { adminIngesteld, supabaseServer } from "@/lib/supabase/server";
import { uuidOfNull } from "@/lib/formulier";
import { BEWAAR_KANDIDATEN_MAANDEN, BRONNEN, HERKOMST_HANDMATIG, faseLabel, faseToon, isSoort, korteDatum, leadDatum, opvolgStand } from "@/lib/leads";
import { KANAAL_LABEL } from "@/lib/statistiek/kanaal";

export const metadata: Metadata = { title: "Lead" };

function Historieregel({ a, soort }: { a: { actie: string; van: string | null; naar: string | null }; soort: string }) {
  if (a.actie === "aangemaakt") return <>Lead toegevoegd</>;
  if (a.actie === "notitie") return <>Notitie toegevoegd</>;
  if (a.actie === "fase") return <>Fase: {faseLabel(soort, a.van ?? "")} naar {faseLabel(soort, a.naar ?? "")}</>;
  if (a.actie === "eigenaar") return <>Eigenaar: {a.naar ?? "niemand"}</>;
  if (a.actie === "toestemming") return <>{a.naar === "ja" ? "Toestemming voor nieuws en vacatures gegeven" : "Toestemming voor nieuws en vacatures ingetrokken"}</>;
  return <>Opvolgen: {a.naar ? a.naar.replace(/^(\d{4}-\d{2}-\d{2})/, (d) => korteDatum(d)) : "geen datum meer"}</>;
}

export default async function Lead({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ fout?: string }> }) {
  const sessie = await vereisBeheerder();
  const id = uuidOfNull((await params).id);
  if (!id) notFound();
  const { fout } = await searchParams;
  const sb = await supabaseServer();
  const [{ data: l, error }, { data: notities }, { data: historiek }, { data: profielen }, contacten, bijlagen, mailstatus] = await Promise.all([
    sb.from("leads").select("*").eq("id", id).maybeSingle(),
    sb.from("lead_notities").select("id, auteur_naam, tekst, aangemaakt").eq("lead_id", id).order("aangemaakt", { ascending: false }).limit(300),
    sb.from("lead_activiteiten").select("id, auteur_naam, actie, van, naar, aangemaakt").eq("lead_id", id).order("aangemaakt", { ascending: false }).limit(300),
    sb.from("profielen").select("id, naam, rol").in("rol", ["creator", "beheerder"]).order("naam"),
    sessie.tweestapAan ? sb.from("lead_contactmomenten").select("id, kanaal, richting, onderwerp, tekst, op, auteur_naam")
      .eq("lead_id", id).order("op", { ascending: false }).order("aangemaakt", { ascending: false }).limit(200) : null,
    sessie.tweestapAan ? sb.from("lead_bijlagen").select("id, naam, bytes, auteur_naam, aangemaakt")
      .eq("lead_id", id).order("aangemaakt", { ascending: false }).limit(200) : null,
    sessie.tweestapAan ? sb.from("lead_mailstatus").select("mail_id, ontvanger, soort, status, bijgewerkt")
      .eq("lead_id", id).order("bijgewerkt", { ascending: false }).limit(100) : null,
  ]);
  if (error) return <p role="alert" className="paneel">De lead kon niet geladen worden. Vernieuw de pagina of probeer het later opnieuw.</p>;
  if (!l || !isSoort(l.soort)) notFound();
  const personen = (profielen ?? []).map((p) => ({ id: p.id as string, naam: (p.naam as string) || "Teamlid" }));
  const st = opvolgStand(l.opvolgen_op, l.fase);
  const whatsapp = whatsappLink(l.telefoon);
  const extra = Object.entries((l.velden ?? {}) as Record<string, string>);
  // Herkomst: automatisch bij websiteleads (eerste bezoek die dag), het antwoord op de vraag, of de keuze bij zelf toevoegen.
  const antwoord = ((l.velden ?? {}) as Record<string, string>)["Hoe ben je bij ons terechtgekomen?"] || (l.herkomst_handmatig ? HERKOMST_HANDMATIG[l.herkomst_handmatig as keyof typeof HERKOMST_HANDMATIG] : null);
  const herkomst = [
    ["Kanaal", l.herkomst_kanaal && l.herkomst_kanaal !== "onbekend" ? KANAAL_LABEL[l.herkomst_kanaal as keyof typeof KANAAL_LABEL] ?? l.herkomst_kanaal : null],
    ["Campagne", l.utm_campaign],
    ["Bron van de link", [l.utm_source, l.utm_medium].filter(Boolean).join(" · ") || null],
    ["Verwezen door", l.herkomst_verwijzer],
    ["Eerste pagina", l.herkomst_landingspagina],
    ["Antwoord op de herkomstvraag", antwoord],
  ].filter(([, v]) => v) as [string, string][];

  return (
    <>
      <Paginakop titel={l.naam} accent={l.soort === "bedrijf" ? (l.bedrijf ?? "bedrijf") : (l.vacature ?? "kandidaat")} terug={{ href: `/leads?soort=${l.soort}`, label: l.soort === "bedrijf" ? "Bedrijven" : "Kandidaten" }}>
        {l.email && (
          <a className="knop" href={`mailto:${l.email}`}>
            Mail {l.naam.split(" ")[0]}
          </a>
        )}
        {l.telefoon && (
          <a className="knop knop-stil" href={`tel:${l.telefoon.replace(/[^\d+]/g, "")}`}>
            Bel
          </a>
        )}
        {whatsapp && l.whatsapp_toestaan && <a className="knop knop-stil" href={whatsapp} target="_blank" rel="noopener noreferrer">WhatsApp</a>}
      </Paginakop>

      <nav className="flex flex-wrap gap-4 mb-5 text-sm" aria-label="Contactfiche">
        <a className="tekstknop" href="#contactverkeer">Contactverkeer</a>
        <a className="tekstknop" href="#bijlagen">Bijlagen</a>
        <a className="tekstknop" href="#notities">Notities</a>
      </nav>

      {fout && (
        <p role="alert" className="paneel mb-6 veld-fout">
          {fout === "cv"
            ? "Het cv kon niet verwijderd worden uit de opslag, dus de lead blijft staan. Probeer het later opnieuw."
            : fout === "toestemming"
              ? "Intrekken lukte niet. Probeer het opnieuw."
              : fout === "dossier"
                ? "Dit item kon niet worden verwijderd. Vernieuw de fiche en probeer het opnieuw."
                : fout === "whatsapp"
                  ? "De WhatsApp-instelling kon niet worden opgeslagen."
                  : "Verwijderen lukte niet. Probeer het opnieuw."}
        </p>
      )}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px] items-start">
        <div className="min-w-0 space-y-6">
          <section className="paneel">
            <div className="flex flex-wrap gap-2 mb-5">
              <span className="label" data-toon={faseToon(l.fase)}>
                {faseLabel(l.soort, l.fase)}
              </span>
              <span className="label">{BRONNEN[l.bron as keyof typeof BRONNEN] ?? l.bron}</span>
              {l.taal === "en" && <span className="label">Engelstalig</span>}
              {l.marketing_toestemming && (
                <span className="label" data-toon="goed">
                  Nieuws en vacatures
                </span>
              )}
              {st && (
                <span className="label" data-toon={st === "achterstallig" ? "fout" : st === "vandaag" ? "let-op" : undefined}>
                  {st === "achterstallig" ? "Opvolging te laat" : st === "vandaag" ? "Vandaag opvolgen" : `Opvolgen op ${korteDatum(l.opvolgen_op)}`}
                </span>
              )}
            </div>
            <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2 text-sm">
              {[
                ["E-mail", l.email && <a href={`mailto:${l.email}`} className="underline underline-offset-2 break-all">{l.email}</a>],
                ["Telefoon", l.telefoon && <a href={`tel:${l.telefoon.replace(/[^\d+]/g, "")}`} className="underline underline-offset-2 tabular-nums">{l.telefoon}</a>],
                ["Bedrijf", l.bedrijf],
                ["Vacature", l.vacature],
                ...extra.map(([k, v]) => [k, /^https?:\/\//.test(v) ? <a href={v} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 break-all">{v}</a> : v] as const),
                ["Binnengekomen", `${leadDatum(l.aangemaakt)}${l.auteur_naam === "Website" ? " via de website" : `, door ${l.auteur_naam}`}`],
                ["Pagina", l.pagina],
              ]
                .filter(([, v]) => v)
                .map(([k, v]) => (
                  <div key={k as string} className="min-w-0">
                    <dt className="etiket mb-1">{k}</dt>
                    <dd className="break-words">{v}</dd>
                  </div>
                ))}
            </dl>
            {l.bericht && (
              <div className="mt-6 pt-5 border-t border-[var(--lijn)]">
                <h2 className="etiket mb-2">Bericht</h2>
                <p className="whitespace-pre-wrap break-words max-w-[70ch]">{l.bericht}</p>
              </div>
            )}
            <details className="mt-6 pt-5 border-t border-[var(--lijn)]">
              <summary className="tekstknop">Gegevens wijzigen</summary>
              <LeadGegevens id={id} soort={l.soort} w={l} />
            </details>
          </section>

          <LeadDossier
            id={id}
            naam={sessie.naam}
            email={outlookAdres(l.email)}
            outlook={Boolean(outlookInstellingen())}
            toegang={sessie.tweestapAan}
            whatsappBeschikbaar={Boolean(whatsapp)}
            whatsappActief={Boolean(l.whatsapp_toestaan)}
            upload={r2Ingesteld() && adminIngesteld() && bijlagen?.data != null}
            contacten={contacten?.data ?? null}
            mailstatus={mailstatus?.data ?? null}
            bijlagen={bijlagen?.data ?? null}
            cv={l.cv_sleutel ? l.cv_naam ?? "" : null}
          />

          <section id="notities" className="paneel scroll-mt-6">
            <h2 className="text-3xl mb-5">Notities</h2>
            {!notities?.length ? (
              <p className="stil">Nog geen notities. Noteer hier telefoontjes, afspraken en wat er beslist is, zodat iedereen mee is.</p>
            ) : (
              <ol className="divide-y divide-[var(--lijn)]">
                {notities.map((n) => (
                  <li key={n.id} className="py-4 first:pt-0">
                    <p className="text-sm mb-2">
                      <strong>{n.auteur_naam}</strong> <span className="stil">op {leadDatum(n.aangemaakt)}</span>
                    </p>
                    <p className="whitespace-pre-wrap break-words">{n.tekst}</p>
                  </li>
                ))}
              </ol>
            )}
            <LeadNotitie id={id} naam={sessie.naam} />
          </section>
        </div>

        <aside className="space-y-6 min-w-0">
          <section className="paneel">
            <h2 className="text-3xl mb-5">Opvolging</h2>
            <LeadOpvolgen key={l.gewijzigd} id={id} soort={l.soort} fase={l.fase} gewijzigd={l.gewijzigd} personen={personen} eigenaar={l.eigenaar} op={l.opvolgen_op} actie={l.opvolg_actie} />
          </section>
          <section className="paneel">
            <h2 className="text-3xl mb-5">Historiek</h2>
            <ol className="space-y-4">
              {historiek?.map((a) => (
                <li key={a.id} className="text-sm break-words">
                  <p>
                    <Historieregel a={a} soort={l.soort} />
                  </p>
                  <p className="stil mt-0.5">
                    {a.auteur_naam}, {leadDatum(a.aangemaakt)}
                  </p>
                </li>
              ))}
            </ol>
          </section>
          <section className="paneel">
            <h2 className="etiket mb-3">Herkomst</h2>
            {herkomst.length ? (
              <dl className="space-y-3 text-sm">
                {herkomst.map(([k, v]) => (
                  <div key={k} className="min-w-0">
                    <dt className="stil">{k}</dt>
                    <dd className="break-words">{v}</dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className="text-sm">
                Onbekend <span className="stil">· geen bezoek met herkomst gevonden en geen antwoord op de herkomstvraag.</span>
              </p>
            )}
          </section>
          <section className="paneel">
            <h2 className="etiket mb-3">Nieuws en vacatures</h2>
            {l.marketing_toestemming ? (
              <>
                <p className="text-sm mb-2">
                  <strong>Toestemming gegeven</strong> <span className="stil">op {leadDatum(l.marketing_toestemming_op)} via de website.</span>
                </p>
                {l.marketing_tekst && <p className="stil text-sm mb-4 break-words">Aangevinkte zin: “{l.marketing_tekst.replace(/^\[(nl|en)\]\s*/, "")}”</p>}
                <details>
                  <summary className="tekstknop">Toestemming intrekken</summary>
                  <form action={trekToestemmingIn} className="mt-3">
                    <input type="hidden" name="id" value={id} />
                    <p className="stil text-sm mb-3">Doe dit als de persoon geen nieuws of vacatures meer wil ontvangen. Opnieuw aanzetten kan alleen de persoon zelf, via een formulier op de website.</p>
                    <button className="knop knop-stil">Ja, intrekken</button>
                  </form>
                </details>
              </>
            ) : (
              <p className="stil text-sm">
                {l.marketing_ingetrokken_op
                  ? `Geen toestemming meer: ingetrokken op ${leadDatum(l.marketing_ingetrokken_op)}. Stuur geen nieuws of vacatures.`
                  : "Geen toestemming. Stuur geen nieuws of vacatures, alleen antwoord op deze aanvraag."}
              </p>
            )}
          </section>
          <section className="paneel">
            <h2 className="etiket mb-3">Privacy</h2>
            <p className="stil text-sm mb-4">
              {l.soort === "kandidaat"
                ? `Kandidaten worden ${BEWAAR_KANDIDATEN_MAANDEN} maanden na de laatste activiteit automatisch verwijderd, met hun cv, bijlagen en handmatig geregistreerd contactverkeer.`
                : "Vraagt iemand om zijn gegevens te wissen, verwijder dan de lead."}
            </p>
            <VerwijderKnop actie={verwijderLead} id={id} wat={`${l.naam}, met notities, geregistreerd contactverkeer, bijlagen en eventuele cv’s`} label="Lead verwijderen" />
          </section>
        </aside>
      </div>
    </>
  );
}
