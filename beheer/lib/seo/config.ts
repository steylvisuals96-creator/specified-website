import "server-only";

export const SEO_PAGINAS = ["/", "/voor-bedrijven", "/voor-engineers", "/vacatures", "/contact", "/faq", "/blog"] as const;
export type SeoPad = (typeof SEO_PAGINAS)[number];

export type ZoekSignaal = {
  pad: SeoPad;
  zoekterm: string;
  vertoningen: number;
  klikken: number;
  positie: number;
  ctr: number;
};

export type Bron = { url: string; titel: string; fragment: string };
export type Rapport = {
  gestartVia?: "cron" | "beheer";
  periode?: { start: string; einde: string };
  signalen?: ZoekSignaal[];
  bronnen?: Pick<Bron, "url" | "titel">[];
  meldingen?: string[];
  cover?: boolean;
};

const geldigAdres = (waarde: string | undefined) => {
  try {
    const url = new URL(waarde ?? "");
    return url.protocol === "https:" && waarde?.replace(/\/$/, "") === url.origin ? url.origin : null;
  } catch {
    return null;
  }
};

export function seoConfig() {
  const property = process.env.SEO_GSC_PROPERTY?.trim();
  const email = process.env.SEO_GSC_CLIENT_EMAIL?.trim();
  const sleutel = process.env.SEO_GSC_PRIVATE_KEY?.replace(/\\n/g, "\n").trim();
  const google = property && email && sleutel ? { property, email, sleutel } : null;
  const site = geldigAdres(process.env.SEO_SITE_URL);
  // Zoeken, schrijven en beeld lopen via Vercel AI Gateway: op Vercel met het token van het project, lokaal met AI_GATEWAY_API_KEY.
  const gateway = Boolean(process.env.VERCEL || process.env.AI_GATEWAY_API_KEY?.trim());
  const opslag = Boolean(process.env.SUPABASE_SECRET_KEY?.trim());
  const planning = Boolean(process.env.CRON_SECRET?.trim());
  return {
    actief: process.env.SEO_BOT_ENABLED === "1",
    automatisch: process.env.SEO_BOT_AUTO_METADATA === "1",
    beeld: process.env.SEO_BOT_IMAGES === "1",
    site,
    google,
    gateway,
    opslag,
    planning,
    kanStarten: Boolean(site && google && gateway && opslag),
  };
}
