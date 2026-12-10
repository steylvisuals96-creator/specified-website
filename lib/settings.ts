import { metEngels } from "./engels";
import { LEEST_UIT_SUPABASE, mediaUrl, supabaseLees } from "./beheer";
import type { Taal } from "./taal";

export type Stat = { waarde: string; label: string };

export type SiteSettings = {
  naam?: string;
  hero_prefix?: string;
  hero_woorden?: { woord: string }[];
  hero_suffix?: string;
  hero_tagline?: string;
  hero_subtitel?: string;
  hero_cta_tekst?: string;
  hero_cta_2_tekst?: string;
  statistieken?: Stat[];
  // Diensten
  kandidaten_tag?: string;
  kandidaten_titel?: string;
  kandidaten_tekst?: string;
  kandidaten_cta?: string;
  bedrijven_tag?: string;
  bedrijven_titel?: string;
  bedrijven_tekst?: string;
  bedrijven_cta?: string;
  // Sectietitels
  jobs_titel?: string;
  jobs_link_tekst?: string;
  contact_titel?: string;
  vacatures_titel?: string;
  sectoren?: { naam: string }[];
  // Over ons / team-kop
  over_titel?: string;
  over_titel_accent?: string;
  over_tekst?: string;
  // SEO
  meta_titel?: string;
  meta_beschrijving?: string;
  // Contact / footer
  contact_email?: string;
  telefoon?: string;
  adres?: string;
  linkedin?: string;
  footer_tekst?: string;
};

export type TeamMember = {
  id: string;
  voornaam?: string;
  achternaam?: string;
  rol?: string;
  bio?: string;
  linkedin?: string;
  fotoUrl?: string;
};

const ROL_LABEL: Record<string, string> = {
  managing_partner: "Managing Partner",
  senior_consultant: "Senior Consultant",
  consultant: "Consultant",
  talent: "Talent Partner",
  office: "Office Manager",
};

export function rolLabel(value?: string): string {
  return value ? ROL_LABEL[value] ?? value : "";
}

type Contact = { email?: string; telefoon?: string; linkedin?: string; footerTekst?: string };

const gevuld = (v: unknown): string | undefined => (typeof v === "string" && v.trim() ? v.trim() : undefined);

/** Alleen https-links: een javascript:-link uit de CMS mag nooit in een href belanden. */
export const veiligeLink = (v?: string): string | undefined => (v && /^https:\/\//i.test(v) ? v : undefined);

/** Contact- en footergegevens uit de homepage-teksten in het beheer. */
export async function getSettings(taal: Taal = "nl"): Promise<SiteSettings> {
  if (!LEEST_UIT_SUPABASE) return {};
  // Er zijn geen aparte instellingen: contact en footer staan bij de homepage-teksten.
  // E-mail, telefoon en LinkedIn staan alleen in de Nederlandse rij; de footerregel is per taal.
  try {
    const sleutels = taal === "nl" ? ["homepage"] : ["homepage", `${taal}:homepage`];
    const rijen = await supabaseLees<{ sleutel: string; waarde: { contact?: Contact } }>(
      `pagina_inhoud?select=sleutel,waarde&sleutel=in.(${encodeURIComponent(sleutels.map((s) => `"${s}"`).join(","))})`,
    );
    const c: Contact = rijen.find((r) => r.sleutel === "homepage")?.waarde?.contact ?? {};
    const eigen: Contact = rijen.find((r) => r.sleutel === sleutels[sleutels.length - 1])?.waarde?.contact ?? {};
    return {
      contact_email: gevuld(c.email),
      telefoon: gevuld(c.telefoon),
      linkedin: veiligeLink(gevuld(c.linkedin)),
      footer_tekst: gevuld(eigen.footerTekst),
    };
  } catch {
    return {};
  }
}

type SupabaseTeamlid = { id: string; voornaam: string; achternaam: string; rol: string; bio: string; linkedin: string | null; foto_id: string | null; en?: { velden?: Record<string, unknown> } };

export async function getTeam(taal: Taal = "nl"): Promise<TeamMember[]> {
  if (!LEEST_UIT_SUPABASE) return [];
  try {
    // RLS geeft anoniem alleen actieve teamleden.
    const rijen = await supabaseLees<SupabaseTeamlid>("team?select=id,voornaam,achternaam,rol,bio,linkedin,foto_id,en&order=volgorde.asc,voornaam.asc&limit=50");
    return rijen.map((rij) => metEngels(rij, taal)).map((m) => ({
      id: m.id,
      voornaam: m.voornaam,
      achternaam: m.achternaam,
      rol: m.rol,
      bio: m.bio,
      linkedin: veiligeLink(m.linkedin ?? undefined),
      fotoUrl: mediaUrl(m.foto_id),
    }));
  } catch {
    return [];
  }
}
