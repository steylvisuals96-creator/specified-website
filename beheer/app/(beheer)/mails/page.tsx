import type { Metadata } from "next";
import Paginakop from "@/components/Paginakop";
import Mailvoorbeeld from "@/components/Mailvoorbeeld";
import { FORMULIEREN, type Soort } from "@/lib/formulieren";
import { formulierBevestiging, formulierMelding } from "@/lib/mail-sjabloon";
import { vereisSessie } from "@/lib/sessie";

export const metadata: Metadata = { title: "Website-mails" };

const VOORBEELDEN = {
  contact: {
    titel: "Contact", pagina: "/contact",
    waarden: { afzender: "Bedrijf", bericht: "Ik wil graag kennismaken en bespreken hoe jullie ons engineeringteam kunnen ondersteunen." },
  },
  aanvraag: {
    titel: "Consultant aanvragen", pagina: "/voor-bedrijven",
    waarden: { bedrijf: "Voorbeeld Techniek", profiel: "Automation engineer", start: "11/01/2027", bericht: "We zoeken ondersteuning bij de automatisering van een productielijn." },
  },
  sollicitatie: {
    titel: "Sollicitatie op een vacature", pagina: "/jobs/automation-engineer", vacature: "Automation Engineer", cv: "cv-voorbeeld.pdf",
    waarden: { woonplaats: "Kontich", beschikbaar: "11/01/2027", bericht: "Ik heb ervaring met PLC-programmering en licht mijn werk graag toe in een gesprek." },
  },
  "open-sollicitatie": {
    titel: "Open sollicitatie", pagina: "/open-sollicitatie", cv: "cv-voorbeeld.pdf",
    waarden: { woonplaats: "Mechelen", herkomst: "Google", bericht: "Ik ben elektromechanisch ingenieur en wil graag kennismaken voor toekomstige projecten." },
  },
} satisfies Record<Soort, {
  titel: string; pagina: string; vacature?: string; cv?: string; waarden: Record<string, string>;
}>;

const SOORTEN = ["contact", "aanvraag", "sollicitatie", "open-sollicitatie"] as const;
const BEVESTIGING = "Van info@specified.be naar de bezoeker. Antwoorden gaan naar info@specified.be.";
const TEKSTVAK = "whitespace-pre-wrap break-words rounded-lg border border-[var(--lijn)] p-3 text-sm";

export default async function WebsiteMails() {
  await vereisSessie();

  return (
    <>
      <Paginakop titel="Website-mails" uitleg="Bekijk per formulier wat de bezoeker en het Specified-team via Resend ontvangen. De voorbeelden gebruiken fictieve gegevens." />
      <div className="grid gap-4">
        {SOORTEN.map((soort) => {
          const voorbeeld = VOORBEELDEN[soort];
          const cv = "cv" in voorbeeld ? voorbeeld.cv : null;
          const invoer: Record<string, string> = {
            naam: "Alex Voorbeeld",
            email: "alex@example.com",
            telefoon: "+32 400 00 00 00",
            ...voorbeeld.waarden,
          };
          const melding = formulierMelding({
            soort,
            vacature: "vacature" in voorbeeld ? voorbeeld.vacature : "",
            naam: invoer.naam,
            waarden: FORMULIEREN[soort].velden.flatMap(({ naam, label }) => invoer[naam] ? [[label, invoer[naam]]] : []),
            cvNaam: cv,
            pagina: voorbeeld.pagina,
            engels: false,
            tijdstip: "10/12/2026, 14:30:00",
            beheer: "https://beheer.specified.be",
          });
          return (
            <section key={soort} className="paneel min-w-0">
              <h2 className="mb-2 text-[26px]">{voorbeeld.titel}</h2>
              <Mailrij label="Bevestiging · Nederlands" mail={formulierBevestiging("nl", soort)} bezorging={BEVESTIGING} />
              <Mailrij label="Bevestiging · Engels" mail={formulierBevestiging("en", soort)} bezorging={BEVESTIGING} />
              <Mailrij
                label="Interne melding"
                mail={melding}
                bezorging={`Van website@specified.be naar Simon en Tom. Antwoorden gaan naar de inzender.${cv ? " Het cv zit in de bijlage." : ""} Bij een Engelstalige inzending vraagt deze mail om in het Engels te antwoorden.`}
              />
            </section>
          );
        })}
        <section className="paneel min-w-0">
          <h2 className="mb-2 text-[26px]">Technische foutmails</h2>
          <p className="stil mb-3 text-sm">Bij serverfouten sturen de website en de oude CMS een mail naar het ingestelde monitoringadres zodra foutmeldingen voor dat project zijn geconfigureerd.</p>
          {["specified-website", "specified-cms"].map((project) => (
            <details key={project} className="border-t border-[var(--lijn)] py-2">
              <summary className="cursor-pointer py-2 text-sm font-medium">[{project}] Error: Tijdelijke serverfout</summary>
              <pre className={TEKSTVAK}>{`Project:   ${project}\nOmgeving:  production\nTijd:      2026-12-10T13:30:00.000Z\nBron:      route\n\nError: Tijdelijke serverfout\n\nDezelfde fout wordt hooguit één keer per uur gemaild. Volledige logs: Vercel > Logs.`}</pre>
            </details>
          ))}
        </section>
      </div>
    </>
  );
}

function Mailrij({
  label,
  mail,
  bezorging,
}: {
  label: string;
  mail: ReturnType<typeof formulierBevestiging>;
  bezorging: string;
}) {
  return (
    <details className="border-t border-[var(--lijn)] py-2">
      <summary className="cursor-pointer py-2 text-sm">
        <span className="stil inline-block min-w-48 pr-2">{label}</span>
        <span className="break-words font-medium">{mail.subject}</span>
      </summary>
      <div className="space-y-3 pb-2 pt-1">
        <p className="stil text-sm">{bezorging}</p>
        <Mailvoorbeeld titel={mail.subject} html={mail.html} />
        <details>
          <summary className="stil cursor-pointer py-1 text-sm">Platte tekst</summary>
          <pre className={TEKSTVAK}>{mail.text}</pre>
        </details>
      </div>
    </details>
  );
}
