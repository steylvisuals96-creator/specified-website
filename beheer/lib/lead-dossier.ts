import { vandaag } from "./leads";

export const KANALEN = { mail: "E-mail", telefoon: "Telefoon", whatsapp: "WhatsApp", gesprek: "Gesprek" } as const;
export type Kanaal = keyof typeof KANALEN;
export const RICHTINGEN = { ontvangen: "Ontvangen", verzonden: "Verzonden", gesprek: "Gesprek" } as const;

export const BIJLAGE_MAX = 4 * 1024 * 1024;
export const BIJLAGE_ACCEPT = ".pdf,.docx,.xlsx,.pptx,.jpg,.jpeg,.png,.eml";
export const bijlageSleutel = (lead: string, bijlage: string) => `lead-bijlage/${lead}/${bijlage}`;

export function dossierDatum(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && value <= vandaag()
    && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
}

export function whatsappLink(telefoon: string | null) {
  if (!telefoon) return null;
  let compact = telefoon.replace(/[\s().-]/g, "");
  if (compact.startsWith("00")) compact = `+${compact.slice(2)}`;
  if (/^0\d{8,9}$/.test(compact)) compact = `+32${compact.slice(1)}`;
  return /^\+[1-9]\d{7,14}$/.test(compact) ? `https://wa.me/${compact.slice(1)}` : null;
}

export type Contactmoment = {
  id: string;
  kanaal: Kanaal;
  richting: keyof typeof RICHTINGEN;
  onderwerp: string | null;
  tekst: string;
  op: string;
  auteur_naam: string;
};

export type Bijlage = {
  id: string;
  naam: string;
  bytes: number;
  auteur_naam: string;
  aangemaakt: string;
};
