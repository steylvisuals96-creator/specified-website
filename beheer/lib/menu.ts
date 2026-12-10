/** Het menu van het beheer: één bron voor de zijbalk, het kruimelpad en het zoekpalet. */
export type Icoon =
  | "overzicht"
  | "vacatures"
  | "blog"
  | "homepage"
  | "paginas"
  | "seo"
  | "team"
  | "media"
  | "revisies"
  | "leads"
  | "mails"
  | "statistieken"
  | "gebruikers"
  | "logboek"
  | "account"
  | "inhoud"
  | "beheer";

export type MenuLink = { href: string; label: string; icoon: Icoon; alleenBeheerder?: boolean };

/**
 * Hoofdgroepen: elk één icoon in de smalle rail. Bij hover over de rail schuift de brede
 * menukolom open met alle groepen; de groep onder de muis licht op.
 */
export type Groep = { naam: string; icoon: Icoon; links: MenuLink[]; kruimel?: boolean };

export const GROEPEN: Groep[] = [
  {
    naam: "Start",
    icoon: "overzicht",
    kruimel: false,
    links: [
      { href: "/", label: "Overzicht", icoon: "overzicht" },
      { href: "/statistieken", label: "Statistieken", icoon: "statistieken", alleenBeheerder: true },
    ],
  },
  {
    naam: "Contacten",
    icoon: "leads",
    links: [
      { href: "/leads", label: "Leads", icoon: "leads", alleenBeheerder: true },
      { href: "/mails", label: "Website-mails", icoon: "mails" },
    ],
  },
  {
    naam: "Inhoud",
    icoon: "inhoud",
    links: [
      { href: "/vacatures", label: "Vacatures", icoon: "vacatures" },
      { href: "/blog", label: "Blog", icoon: "blog" },
      { href: "/team", label: "Team", icoon: "team" },
      { href: "/media", label: "Media", icoon: "media" },
    ],
  },
  {
    naam: "Website",
    icoon: "homepage",
    links: [
      { href: "/homepage", label: "Homepage", icoon: "homepage", alleenBeheerder: true },
      { href: "/paginas", label: "Pagina's", icoon: "paginas", alleenBeheerder: true },
      { href: "/seo", label: "SEO-bot", icoon: "seo", alleenBeheerder: true },
    ],
  },
  {
    naam: "Beheer",
    icoon: "beheer",
    links: [
      { href: "/revisies", label: "Revisies", icoon: "revisies" },
      { href: "/gebruikers", label: "Gebruikers", icoon: "gebruikers", alleenBeheerder: true },
      { href: "/logboek", label: "Logboek", icoon: "logboek", alleenBeheerder: true },
      { href: "/account", label: "Account", icoon: "account" },
    ],
  },
];

/** De groepen die deze gebruiker ziet. */
export const groepenVoor = (beheerder: boolean) =>
  GROEPEN.map((g) => ({ ...g, links: g.links.filter((l) => beheerder || !l.alleenBeheerder) })).filter((g) => g.links.length);


export const isActief = (pad: string, href: string) => (href === "/" ? pad === "/" : pad === href || pad.startsWith(`${href}/`));

/** Groep en menu-item waar een pad onder valt, voor het kruimelpad. */
export function waar(pad: string): { groep: string | null; link: MenuLink } | null {
  for (const g of GROEPEN) {
    const link = [...g.links].sort((a, b) => b.href.length - a.href.length).find((l) => isActief(pad, l.href));
    if (link) return { groep: g.kruimel === false ? null : g.naam, link };
  }
  return null;
}
