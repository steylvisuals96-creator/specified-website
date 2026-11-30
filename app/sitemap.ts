import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";
import { getBlogPosts } from "@/lib/blog";
import { getVacatures } from "@/lib/vacatures";
import { lokaalPad } from "@/lib/taal";

export const revalidate = 3600;

const NOG_IN_SITEMAP = 30 * 24 * 60 * 60 * 1000;

/** Beide talen van een pagina, met hreflang zodat Google ze aan elkaar koppelt. */
function inBeideTalen(nlPad: string, rest: Omit<MetadataRoute.Sitemap[number], "url" | "alternates">): MetadataRoute.Sitemap {
  const nl = `${SITE_URL}${nlPad}`;
  const en = `${SITE_URL}${lokaalPad("en", nlPad)}`;
  const alternates = { languages: { "nl-BE": nl, en } };
  return [
    { url: nl, alternates, ...rest },
    { url: en, alternates, ...rest },
  ];
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [posts, vacatures] = await Promise.all([getBlogPosts(), getVacatures()]);

  const vaste: MetadataRoute.Sitemap = [
    ...inBeideTalen("/", { changeFrequency: "weekly", priority: 1 }),
    ...inBeideTalen("/vacatures", { changeFrequency: "daily", priority: 0.9 }),
    ...inBeideTalen("/voor-bedrijven", { changeFrequency: "monthly", priority: 0.9 }),
    ...inBeideTalen("/voor-engineers", { changeFrequency: "monthly", priority: 0.9 }),
    ...inBeideTalen("/open-sollicitatie", { changeFrequency: "yearly", priority: 0.6 }),
    ...inBeideTalen("/blog", { changeFrequency: "weekly", priority: 0.8 }),
    ...inBeideTalen("/faq", { changeFrequency: "monthly", priority: 0.5 }),
    ...inBeideTalen("/contact", { changeFrequency: "yearly", priority: 0.6 }),
    ...inBeideTalen("/disclaimer", { changeFrequency: "yearly", priority: 0.2 }),
    ...inBeideTalen("/toegankelijkheid", { changeFrequency: "yearly", priority: 0.2 }),
    ...inBeideTalen("/privacy", { changeFrequency: "yearly", priority: 0.2 }),
    ...inBeideTalen("/cookies", { changeFrequency: "yearly", priority: 0.2 }),
  ];

  // Met een Engelse vertaling beide talen; anders alleen de Nederlandse pagina
  // (de Engelse verwijst er dan met canonical naar).
  const item = (nlPad: string, heeftEngels: boolean | undefined, rest: Omit<MetadataRoute.Sitemap[number], "url" | "alternates">) =>
    heeftEngels ? inBeideTalen(nlPad, rest) : [{ url: `${SITE_URL}${nlPad}`, ...rest }];

  const artikels: MetadataRoute.Sitemap = posts.flatMap((p) =>
    item(`/blog/${p.slug}`, p.heeftEngels, {
      lastModified: p.publicatiedatum ? new Date(p.publicatiedatum) : undefined,
      changeFrequency: "monthly",
      priority: 0.7,
    }),
  );

  // lastModified is de laatste wijziging, niet de plaatsingsdatum: zo ziet Google dat er iets veranderde.
  // Een ingevulde vacature blijft daarna nog 30 dagen staan, zodat Google langskomt, `noindex` ziet
  // en haar uit de resultaten haalt. Daarna valt ze uit de sitemap (de pagina blijft bereikbaar).
  const jobs: MetadataRoute.Sitemap = vacatures
    .filter((v) => !v.ingevuld || (v.gewijzigd !== undefined && Date.now() - Date.parse(v.gewijzigd) < NOG_IN_SITEMAP))
    .flatMap((v) => {
      const datum = v.gewijzigd ?? v.geplaatst;
      return item(`/vacatures/${v.slug}`, v.heeftEngels, {
        lastModified: datum ? new Date(datum) : undefined,
        changeFrequency: "weekly",
        priority: 0.8,
      });
    });

  return [...vaste, ...jobs, ...artikels];
}
