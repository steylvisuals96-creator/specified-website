export type OutlookBericht = {
  id: string;
  mailbox: string;
  richting: "ontvangen" | "verzonden";
  onderwerp: string;
  tekst: string;
  tijd: string;
  link: string | null;
  heeftBijlagen: boolean;
};

type Ontvanger = { emailAddress?: { address?: string } };

export type GraphBericht = {
  id: string;
  internetMessageId?: string;
  subject?: string;
  body?: { contentType: string; content?: string };
  bodyPreview?: string;
  receivedDateTime?: string;
  sentDateTime?: string;
  isDraft?: boolean;
  from?: Ontvanger;
  toRecipients?: Ontvanger[];
  ccRecipients?: Ontvanger[];
  bccRecipients?: Ontvanger[];
  webLink?: string;
  hasAttachments?: boolean;
};

export function outlookAdres(adres: string | null | undefined) {
  const waarde = adres?.trim().toLowerCase();
  return waarde && /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,63}$/.test(waarde) ? waarde : null;
}

function outlookLink(link: string | undefined) {
  if (!link) return null;
  try {
    const url = new URL(link);
    if (url.protocol === "https:" && ["outlook.office.com", "outlook.office365.com", "outlook.cloud.microsoft"].includes(url.hostname)) return url.href;
  } catch {
    // De mail blijft leesbaar zonder link.
  }
  return null;
}

export function vertaalOutlookBericht(item: GraphBericht, lead: string, account: string, naam: string, magOpenen: boolean): OutlookBericht | null {
  if (!item.id || item.isDraft) return null;
  const van = outlookAdres(item.from?.emailAddress?.address);
  const aan = [...(item.toRecipients ?? []), ...(item.ccRecipients ?? []), ...(item.bccRecipients ?? [])]
    .map((r) => outlookAdres(r.emailAddress?.address));
  const ontvangen = van === lead && aan.includes(account);
  const verzonden = van === account && aan.includes(lead);
  if (!ontvangen && !verzonden) return null;
  const tijd = ontvangen ? item.receivedDateTime : item.sentDateTime;
  if (!tijd || !Number.isFinite(Date.parse(tijd))) return null;

  return {
    id: item.internetMessageId || item.id,
    mailbox: naam,
    richting: ontvangen ? "ontvangen" : "verzonden",
    onderwerp: item.subject?.slice(0, 300) || "Geen onderwerp",
    tekst: ((item.body?.contentType === "text" ? item.body.content : item.bodyPreview) ?? "").slice(0, 20000),
    tijd,
    link: magOpenen ? outlookLink(item.webLink) : null,
    heeftBijlagen: Boolean(item.hasAttachments),
  };
}
