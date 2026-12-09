export const RESEND_STATUS = {
  sent: { label: "In verzending", toon: undefined },
  delivery_delayed: { label: "Vertraagd", toon: "let-op" },
  delivered: { label: "Afgeleverd bij mailserver", toon: "goed" },
  bounced: { label: "Geweigerd door mailserver", toon: "fout" },
  failed: { label: "Verzending mislukt", toon: "fout" },
  suppressed: { label: "Verzending geblokkeerd", toon: "fout" },
  complained: { label: "Gemarkeerd als spam", toon: "fout" },
} as const;

export type LeadMailstatus = {
  mail_id: string;
  ontvanger: string;
  soort: "melding" | "bevestiging";
  status: keyof typeof RESEND_STATUS;
  bijgewerkt: string;
};
