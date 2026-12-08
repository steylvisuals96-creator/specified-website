/** Links met UTM om vacatures en artikels te delen, zodat de herkomst overal hetzelfde ingevuld is. */
export type UtmDoel = "linkedin" | "indeed" | "stepstone" | "jobat" | "vdab" | "mail" | "nieuwsbrief" | "qr";

export const UTM_DOELEN: Record<UtmDoel, { label: string; source: string; medium: string }> = {
  linkedin: { label: "LinkedIn", source: "linkedin", medium: "social" },
  indeed: { label: "Indeed", source: "indeed", medium: "vacaturesite" },
  stepstone: { label: "StepStone", source: "stepstone", medium: "vacaturesite" },
  jobat: { label: "Jobat", source: "jobat", medium: "vacaturesite" },
  vdab: { label: "VDAB", source: "vdab", medium: "vacaturesite" },
  mail: { label: "Mail", source: "mail", medium: "email" },
  nieuwsbrief: { label: "Nieuwsbrief", source: "nieuwsbrief", medium: "email" },
  qr: { label: "QR-code", source: "qr", medium: "offline" },
};

export function utmLink(basis: string, doel: UtmDoel, campagne: string): string {
  const url = new URL(basis);
  url.searchParams.set("utm_source", UTM_DOELEN[doel].source);
  url.searchParams.set("utm_medium", UTM_DOELEN[doel].medium);
  url.searchParams.set("utm_campaign", campagne);
  return url.toString();
}
