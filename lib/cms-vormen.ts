/**
 * Vormen van wat het live voorbeeld en de opgeslagen homepage-teksten aanleveren.
 * Het zijn gegevens van buiten: niets hiervan is gegarandeerd, de lezers
 * controleren zelf.
 */
export type CmsArtikel = {
  id: string;
  titel: string;
  slug: string;
  samenvatting?: string;
  publicatiedatum?: string;
  cover?: { url?: string } | null;
  cover_url?: string;
  auteur?: { voornaam?: string; achternaam?: string; naam?: string } | string | number | null;
  inhoud?: unknown;
  meta_titel?: string;
  meta_beschrijving?: string;
};

export type CmsTeamlid = {
  id: string;
  voornaam: string;
  achternaam: string;
  rol: string;
  bio: string;
  linkedin?: string;
  foto?: { url?: string } | null;
};

type Velden = Record<string, unknown>;

export type CmsWebsite = {
  hero?: Velden;
  tekening?: Velden;
  callouts?: Velden[];
  consultants?: Velden & { profielen?: Velden[] };
  diensten_bedrijven?: Velden;
  diensten_engineers?: Velden;
  jobs?: Velden;
  team?: Velden;
  cta?: Velden;
  contact?: Velden;
};
