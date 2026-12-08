"use client";

import { useActionState, useState } from "react";
import { maakLead, noteerBijLead, volgLeadOp, wijzigLead } from "@/lib/acties/leads";
import { FASEN, HERKOMST_HANDMATIG, SOORTEN, type Soort } from "@/lib/leads";
import { LEEG, type Resultaat } from "@/lib/formulier";

export type Persoon = { id: string; naam: string };

function Melding({ staat }: { staat: Resultaat }) {
  return staat.melding ? (
    <p role={staat.ok ? "status" : "alert"} className={staat.ok ? "text-[var(--accent)] bevestigd" : "veld-fout"}>
      {staat.melding}
    </p>
  ) : null;
}

function Veld({ naam, label, staat, type = "text", standaard, max, verplicht, auto }: { naam: string; label: string; staat: Resultaat; type?: string; standaard?: string | null; max: number; verplicht?: boolean; auto?: string }) {
  const fout = staat.velden?.[naam];
  return (
    <div>
      <label htmlFor={`lead-${naam}`} className="veld-label">
        {label}
        {!verplicht && <span className="stil font-normal"> (optioneel)</span>}
      </label>
      <input id={`lead-${naam}`} name={naam} type={type} defaultValue={standaard ?? ""} className="invoer" maxLength={max} required={verplicht} autoComplete={auto ?? "off"} aria-invalid={!!fout} aria-describedby={fout ? `lead-${naam}-fout` : undefined} />
      {fout && (
        <p id={`lead-${naam}-fout`} className="veld-fout">
          {fout}
        </p>
      )}
    </div>
  );
}

type Gegevens = { naam?: string; email?: string | null; telefoon?: string | null; bedrijf?: string | null; vacature?: string | null; bericht?: string | null; herkomst_handmatig?: string | null };

function Contactvelden({ soort, staat, w = {} }: { soort: Soort; staat: Resultaat; w?: Gegevens }) {
  return (
    <>
      <div className="grid gap-5 sm:grid-cols-2">
        <Veld naam="naam" label={soort === "bedrijf" ? "Naam contactpersoon" : "Naam"} staat={staat} standaard={w.naam} max={160} verplicht />
        {soort === "bedrijf" ? <Veld naam="bedrijf" label="Bedrijf" staat={staat} standaard={w.bedrijf} max={200} /> : <Veld naam="vacature" label="Vacature of profiel" staat={staat} standaard={w.vacature} max={200} />}
        <Veld naam="email" label="E-mail" type="email" staat={staat} standaard={w.email} max={200} />
        <Veld naam="telefoon" label="Telefoon" type="tel" staat={staat} standaard={w.telefoon} max={60} />
        <div>
          <label htmlFor="lead-herkomst" className="veld-label">
            Hoe kwam deze lead bij ons? <span className="stil font-normal">(optioneel)</span>
          </label>
          <select id="lead-herkomst" name="herkomst_handmatig" className="invoer" defaultValue={w.herkomst_handmatig ?? ""}>
            <option value="">Niet ingevuld</option>
            {Object.entries(HERKOMST_HANDMATIG).map(([waarde, label]) => (
              <option key={waarde} value={waarde}>
                {label}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div>
        <label htmlFor="lead-bericht" className="veld-label">
          {soort === "bedrijf" ? "Vraag of behoefte" : "Over de kandidaat"} <span className="stil font-normal">(optioneel)</span>
        </label>
        <textarea id="lead-bericht" name="bericht" defaultValue={w.bericht ?? ""} className="invoer min-h-32" rows={5} maxLength={6000} />
      </div>
    </>
  );
}

function Opvolgvelden({ personen, eigenaar, op, actie }: { personen: Persoon[]; eigenaar?: string | null; op?: string | null; actie?: string | null }) {
  return (
    <>
      <div>
        <label htmlFor="lead-eigenaar" className="veld-label">
          Eigenaar
        </label>
        <select id="lead-eigenaar" name="eigenaar" className="invoer" defaultValue={eigenaar ?? ""}>
          <option value="">Niemand</option>
          {personen.map((p) => (
            <option key={p.id} value={p.id}>
              {p.naam}
            </option>
          ))}
          {/* Een beheerder ziet het creator-profiel niet (RLS op profielen): behoud de eigenaar bij opslaan. */}
          {eigenaar && !personen.some((p) => p.id === eigenaar) && <option value={eigenaar}>Huidige eigenaar</option>}
        </select>
      </div>
      <div>
        <label htmlFor="lead-opvolgen" className="veld-label">
          Opvolgen op
        </label>
        <input id="lead-opvolgen" name="opvolgen_op" type="date" className="invoer" defaultValue={op ?? ""} />
      </div>
      <div>
        <label htmlFor="lead-actie" className="veld-label">
          Volgende stap
        </label>
        <input id="lead-actie" name="opvolg_actie" className="invoer" defaultValue={actie ?? ""} maxLength={200} placeholder="Bijvoorbeeld: terugbellen over de start" />
      </div>
    </>
  );
}

export function NieuweLead({ soort: begin, personen, ik }: { soort: Soort; personen: Persoon[]; ik: string }) {
  const [staat, actie, bezig] = useActionState(maakLead, LEEG);
  const [soort, setSoort] = useState<Soort>(begin);
  return (
    <form action={actie} className="paneel max-w-[820px] space-y-6">
      <fieldset>
        <legend className="veld-label">Soort lead</legend>
        <div className="segment" role="radiogroup">
          {(Object.keys(SOORTEN) as Soort[]).map((s) => (
            <button key={s} type="button" role="radio" aria-checked={soort === s} aria-pressed={soort === s} onClick={() => setSoort(s)}>
              {s === "bedrijf" ? "Bedrijf" : "Kandidaat"}
            </button>
          ))}
        </div>
        <input type="hidden" name="soort" value={soort} />
      </fieldset>
      <Contactvelden key={soort} soort={soort} staat={staat} />
      <div className="grid gap-5 sm:grid-cols-3">
        <Opvolgvelden personen={personen} eigenaar={ik} />
      </div>
      <Melding staat={staat} />
      <button className="knop" disabled={bezig}>
        {bezig ? "Lead toevoegen…" : "Lead toevoegen"}
      </button>
    </form>
  );
}

export function LeadGegevens({ id, soort, w }: { id: string; soort: Soort; w: Gegevens }) {
  const [staat, actie, bezig] = useActionState(wijzigLead, LEEG);
  return (
    <form action={actie} className="space-y-5 mt-5">
      <input type="hidden" name="id" value={id} />
      <Contactvelden soort={soort} staat={staat} w={w} />
      <Melding staat={staat} />
      <button className="knop knop-stil" disabled={bezig}>
        {bezig ? "Opslaan…" : "Gegevens opslaan"}
      </button>
    </form>
  );
}

export function LeadOpvolgen(p: { id: string; soort: Soort; fase: string; gewijzigd: string; personen: Persoon[]; eigenaar: string | null; op: string | null; actie: string | null }) {
  const [staat, actie, bezig] = useActionState(volgLeadOp, LEEG);
  return (
    <form action={actie} className="space-y-5">
      <input type="hidden" name="id" value={p.id} />
      <input type="hidden" name="soort" value={p.soort} />
      <input type="hidden" name="gewijzigd" value={staat.opgeslagen ?? p.gewijzigd} />
      <div>
        <label htmlFor="lead-fase" className="veld-label">
          Fase
        </label>
        <select id="lead-fase" name="fase" className="invoer" defaultValue={p.fase}>
          {Object.entries(FASEN[p.soort]).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
      </div>
      <Opvolgvelden personen={p.personen} eigenaar={p.eigenaar} op={p.op} actie={p.actie} />
      <Melding staat={staat} />
      <button className="knop" disabled={bezig}>
        {bezig ? "Opslaan…" : "Opvolging opslaan"}
      </button>
    </form>
  );
}

export function LeadNotitie({ id, naam }: { id: string; naam: string }) {
  const [tekst, setTekst] = useState("");
  const [staat, actie, bezig] = useActionState(async (vorige: Resultaat, fd: FormData) => {
    const r = await noteerBijLead(vorige, fd);
    if (r.ok) setTekst("");
    return r;
  }, LEEG);
  return (
    <form action={actie} className="space-y-4 mt-7">
      <input type="hidden" name="id" value={id} />
      <label htmlFor="lead-notitie" className="veld-label">
        Notitie als {naam}
      </label>
      <textarea id="lead-notitie" name="tekst" value={tekst} onChange={(e) => setTekst(e.target.value)} className="invoer" rows={4} required maxLength={4000} placeholder="Wat is er besproken? Wat is de afspraak?" />
      <Melding staat={staat} />
      <button className="knop knop-stil" disabled={bezig}>
        {bezig ? "Notitie toevoegen…" : "Notitie toevoegen"}
      </button>
    </form>
  );
}
