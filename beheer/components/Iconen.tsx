import type { Icoon } from "@/lib/menu";

/** Lijniconen (24er raster) voor menu, rail en zoekpalet. */
const PADEN: Record<Icoon | "meer" | "zoek" | "uit" | "plus", React.ReactNode> = {
  overzicht: (
    <>
      <rect x="4" y="4" width="7" height="7" rx="1.5" />
      <rect x="13" y="4" width="7" height="4" rx="1.5" />
      <rect x="13" y="10" width="7" height="10" rx="1.5" />
      <rect x="4" y="13" width="7" height="7" rx="1.5" />
    </>
  ),
  vacatures: (
    <>
      <rect x="3.5" y="7" width="17" height="12.5" rx="2" />
      <path d="M9 7V4.5h6V7M3.5 12.5h17" />
    </>
  ),
  blog: <path d="M6 3.5h8.5l4 4V20a.5.5 0 0 1-.5.5H6a.5.5 0 0 1-.5-.5V4a.5.5 0 0 1 .5-.5ZM14.5 3.5v4h4M8.5 12h7M8.5 15.5h7" />,
  homepage: (
    <>
      <rect x="3.5" y="4.5" width="17" height="15" rx="2" />
      <path d="M3.5 8.5h17M7 12.5h6M7 15.5h10" />
    </>
  ),
  paginas: (
    <>
      <path d="M7.5 7.5V4.5h12v12h-3" />
      <rect x="4.5" y="7.5" width="12" height="12" rx="1.5" />
    </>
  ),
  seo: (
    <>
      <circle cx="10.5" cy="10.5" r="6" />
      <path d="m15 15 5 5M8 10.5h5M10.5 8v5" />
    </>
  ),
  team: (
    <>
      <circle cx="9" cy="8.5" r="3" />
      <path d="M3.5 19c.5-3 2.6-4.5 5.5-4.5s5 1.5 5.5 4.5M15.5 6a3 3 0 0 1 0 5.5M17 14.6c2 .5 3.2 2 3.5 4.4" />
    </>
  ),
  media: (
    <>
      <rect x="3.5" y="5" width="17" height="14" rx="2" />
      <path d="m3.5 16 5-5 4 4 2.5-2.5 5.5 5.5" />
      <circle cx="15.5" cy="9" r="1.4" />
    </>
  ),
  revisies: <path d="M4 5.5A1.5 1.5 0 0 1 5.5 4h13A1.5 1.5 0 0 1 20 5.5v9a1.5 1.5 0 0 1-1.5 1.5H11l-4.5 3.5V16H5.5A1.5 1.5 0 0 1 4 14.5zM8 8.5h8M8 11.5h5" />,
  leads: (
    <>
      <path d="M3.5 5.5h17l-6.5 7.5v5.5l-4 2v-7.5z" />
    </>
  ),
  mails: (
    <>
      <rect x="3.5" y="5.5" width="17" height="13" rx="2" />
      <path d="m4.5 7 7.5 5.5L19.5 7" />
    </>
  ),
  statistieken: <path d="M4 4.5v15h16M7.5 15l3.5-4 3 2.5 5-6" />,
  gebruikers: (
    <>
      <circle cx="12" cy="8.5" r="3.5" />
      <path d="M5 20c.6-3.6 3.3-5.5 7-5.5s6.4 1.9 7 5.5" />
    </>
  ),
  logboek: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  account: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 3.5v2.2M12 18.3v2.2M3.5 12h2.2M18.3 12h2.2M6 6l1.6 1.6M16.4 16.4 18 18M6 18l1.6-1.6M16.4 7.6 18 6" />
    </>
  ),
  inhoud: (
    <>
      <rect x="4.5" y="3.5" width="11" height="14" rx="1.5" />
      <path d="M8.5 20.5h9a2 2 0 0 0 2-2V7.5M7.5 7.5h5M7.5 10.5h5M7.5 13.5h3" />
    </>
  ),
  beheer: <path d="M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.5v5" />,
  meer: (
    <>
      <rect x="4" y="4" width="6.5" height="6.5" rx="1.5" />
      <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" />
      <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" />
      <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" />
    </>
  ),
  zoek: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m16 16 4 4" />
    </>
  ),
  uit: <path d="M14 4.5H6.5a1 1 0 0 0-1 1v13a1 1 0 0 0 1 1H14M10 12h10M17 9l3 3-3 3" />,
  plus: <path d="M12 5v14M5 12h14" />,
};

export default function Icoon({ naam, className = "w-4 h-4", dik = 1.5 }: { naam: keyof typeof PADEN; className?: string; dik?: number }) {
  return (
    <svg viewBox="0 0 24 24" className={`${className} flex-none fill-none stroke-current`} strokeWidth={dik} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {PADEN[naam]}
    </svg>
  );
}
