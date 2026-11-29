/** Het menu van het beheer: één bron voor de zijbalk, het kruimelpad en het zoekpalet. */
export type Icoon =
  | "overzicht"
  | "vacatures"
  | "blog"
  | "homepage"
  | "paginas"
  | "seizoensthema"
  | "seo"
  | "team"
  | "media"
  | "revisies"
  | "gebruikers"
  | "logboek"
  | "account";

export type MenuLink = { href: string; label: string; icoon: Icoon; alleenBeheerder?: boolean };

export const GROEPEN: { naam: string; links: MenuLink[] }[] = [
  {
    naam: "Website",
    links: [
      { href: "/", label: "Overzicht", icoon: "overzicht" },
      { href: "/vacatures", label: "Vacatures", icoon: "vacatures" },
      { href: "/blog", label: "Blog", icoon: "blog" },
      { href: "/homepage", label: "Homepage", icoon: "homepage", alleenBeheerder: true },
      { href: "/paginas", label: "Pagina's", icoon: "paginas", alleenBeheerder: true },
      { href: "/seizoensthema", label: "Seizoensthema", icoon: "seizoensthema", alleenBeheerder: true },
      { href: "/seo", label: "SEO-bot", icoon: "seo", alleenBeheerder: true },
      { href: "/team", label: "Team", icoon: "team" },
      { href: "/media", label: "Media", icoon: "media" },
    ],
  },
  {
    naam: "Beheer",
    links: [
      { href: "/revisies", label: "Revisies", icoon: "revisies" },
      { href: "/gebruikers", label: "Gebruikers", icoon: "gebruikers", alleenBeheerder: true },
      { href: "/logboek", label: "Logboek", icoon: "logboek", alleenBeheerder: true },
      { href: "/account", label: "Account", icoon: "account" },
    ],
  },
];

export const isActief = (pad: string, href: string) => (href === "/" ? pad === "/" : pad === href || pad.startsWith(`${href}/`));

/** Groep en menu-item waar een pad onder valt, voor het kruimelpad. */
export function waar(pad: string): { groep: string; link: MenuLink } | null {
  for (const g of GROEPEN) {
    const link = [...g.links].sort((a, b) => b.href.length - a.href.length).find((l) => isActief(pad, l.href));
    if (link) return { groep: g.naam, link };
  }
  return null;
}
