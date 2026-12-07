import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { adminIngesteld, supabaseAdmin } from "./supabase/server";
import { outlookAdres, vertaalOutlookBericht, type GraphBericht } from "./outlook-bericht";
import { uuidOfNull } from "./formulier";

export const OUTLOOK_PAD = "/leads/outlook";
export const OUTLOOK_COOKIE = "specified-outlook-oauth";
const SCOPE = "https://graph.microsoft.com/User.Read https://graph.microsoft.com/Mail.Read offline_access";
const GRAPH = "https://graph.microsoft.com/v1.0";

export function outlookInstellingen() {
  const { OUTLOOK_TENANT_ID, OUTLOOK_CLIENT_ID, OUTLOOK_CLIENT_SECRET, OUTLOOK_TOKEN_SLEUTEL, OUTLOOK_MAILBOXEN, NEXT_PUBLIC_BEHEER_URL } = process.env;
  const mailboxen = (OUTLOOK_MAILBOXEN ?? "").split(",").map(outlookAdres).filter((adres): adres is string => adres !== null);
  const sleutel = Buffer.from(OUTLOOK_TOKEN_SLEUTEL ?? "", "base64");
  if (!OUTLOOK_TENANT_ID || !uuidOfNull(OUTLOOK_TENANT_ID) || !OUTLOOK_CLIENT_ID || !uuidOfNull(OUTLOOK_CLIENT_ID)
    || !OUTLOOK_CLIENT_SECRET || sleutel.length !== 32 || !mailboxen.length || !NEXT_PUBLIC_BEHEER_URL || !adminIngesteld()) return null;

  const oorsprong = URL.parse(NEXT_PUBLIC_BEHEER_URL)?.origin;
  if (!oorsprong?.startsWith("https://") && oorsprong !== "http://localhost:3004") return null;
  return {
    eindpunt: `https://login.microsoftonline.com/${OUTLOOK_TENANT_ID}/oauth2/v2.0`,
    client: OUTLOOK_CLIENT_ID,
    geheim: OUTLOOK_CLIENT_SECRET,
    terug: `${oorsprong}${OUTLOOK_PAD}/terug`,
    sleutel,
    mailboxen,
  };
}

type Instellingen = NonNullable<ReturnType<typeof outlookInstellingen>>;
type OAuthStand = { gebruiker: string; state: string; verifier: string; tot: number };

function versleutel(waarde: string, cfg: Instellingen, context: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", cfg.sleutel, iv);
  cipher.setAAD(Buffer.from(context));
  const inhoud = Buffer.concat([cipher.update(waarde, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), inhoud]).toString("base64url");
}

function ontsleutel(waarde: string, cfg: Instellingen, context: string) {
  const buffer = Buffer.from(waarde, "base64url");
  const cipher = createDecipheriv("aes-256-gcm", cfg.sleutel, buffer.subarray(0, 12));
  cipher.setAAD(Buffer.from(context));
  cipher.setAuthTag(buffer.subarray(12, 28));
  return Buffer.concat([cipher.update(buffer.subarray(28)), cipher.final()]).toString("utf8");
}

const tokenContext = (gebruiker: string) => `specified:outlook:token:v1:${gebruiker}`;
const oauthContext = "specified:outlook:oauth:v1";

export function startOutlook(cfg: Instellingen, gebruiker: string, email: string) {
  const stand: OAuthStand = {
    gebruiker, state: randomBytes(32).toString("base64url"), verifier: randomBytes(48).toString("base64url"), tot: Date.now() + 10 * 60_000,
  };
  const url = new URL(`${cfg.eindpunt}/authorize`);
  url.search = new URLSearchParams({
    client_id: cfg.client, response_type: "code", redirect_uri: cfg.terug, response_mode: "query", scope: SCOPE,
    state: stand.state, code_challenge_method: "S256", code_challenge: createHash("sha256").update(stand.verifier).digest("base64url"),
    login_hint: email,
  }).toString();
  return { url, cookie: versleutel(JSON.stringify(stand), cfg, oauthContext) };
}

export function leesOutlookStand(cfg: Instellingen, waarde: string, state: string, gebruiker: string) {
  if (!waarde || !state) return null;
  try {
    const stand = JSON.parse(ontsleutel(waarde, cfg, oauthContext)) as OAuthStand;
    return stand.gebruiker === gebruiker && stand.state === state && stand.tot > Date.now() ? stand : null;
  } catch {
    return null;
  }
}

async function token(cfg: Instellingen, velden: Record<string, string>) {
  const res = await fetch(`${cfg.eindpunt}/token`, {
    method: "POST",
    body: new URLSearchParams({ client_id: cfg.client, client_secret: cfg.geheim, scope: SCOPE, ...velden }),
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error("Outlook-token geweigerd");
  const resultaat = await res.json() as { access_token?: string; refresh_token?: string };
  if (!resultaat.access_token) throw new Error("Outlook-token ontbreekt");
  return { toegang: resultaat.access_token, vernieuwing: resultaat.refresh_token };
}

async function graph<T>(pad: string, toegang: string, prefer?: string): Promise<T> {
  const res = await fetch(`${GRAPH}${pad}`, {
    headers: { Authorization: `Bearer ${toegang}`, ...(prefer ? { Prefer: prefer } : {}) },
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error("Outlook tijdelijk niet beschikbaar");
  return await res.json() as T;
}

export async function verbindOutlook(cfg: Instellingen, stand: OAuthStand, code: string, zakelijkEmail: string, naam: string) {
  const { toegang, vernieuwing } = await token(cfg, {
    grant_type: "authorization_code", code, code_verifier: stand.verifier, redirect_uri: cfg.terug,
  });
  if (!vernieuwing) throw new Error("Outlook gaf geen ververssleutel");
  const profiel = await graph<{ id: string; mail?: string; userPrincipalName?: string }>("/me?$select=id,mail,userPrincipalName", toegang);
  const email = outlookAdres(profiel.mail || profiel.userPrincipalName);
  if (!profiel.id || !email || email !== zakelijkEmail || !cfg.mailboxen.includes(email)) return false;
  const { error } = await supabaseAdmin().from("lead_outlook_accounts").upsert({
    gebruiker: stand.gebruiker, graph_id: profiel.id, email, naam: naam.slice(0, 250) || email,
    token: versleutel(vernieuwing, cfg, tokenContext(stand.gebruiker)), gekoppeld: new Date().toISOString(),
  }, { onConflict: "gebruiker" });
  if (error) throw new Error("Outlook-koppeling kon niet opgeslagen worden");
  return true;
}

type Account = { gebruiker: string; email: string; naam: string; token: string; gekoppeld: string };

export async function outlookBerichten(cfg: Instellingen, leadEmail: string, kijker: string) {
  const sb = supabaseAdmin({ timeout: 5000 });
  const accounts = sb.from("lead_outlook_accounts");
  const { data, error } = await accounts.select("gebruiker,email,naam,token,gekoppeld").in("email", cfg.mailboxen);
  if (error) throw new Error("Outlook-koppelingen onbereikbaar");
  const velden = "id,internetMessageId,subject,body,bodyPreview,receivedDateTime,sentDateTime,isDraft,from,toRecipients,ccRecipients,bccRecipients,webLink,hasAttachments";
  const query = new URLSearchParams({ "$search": `"participants:${leadEmail}"`, "$select": velden, "$top": "50" });
  const bronnen = await Promise.allSettled(((data ?? []) as Account[]).map(async (account) => {
    const context = tokenContext(account.gebruiker);
    const { toegang, vernieuwing } = await token(cfg, {
      grant_type: "refresh_token", refresh_token: ontsleutel(account.token, cfg, context),
    });
    if (vernieuwing) {
      // Een ander verzoek kan het token intussen hebben ververst of de eigenaar kan ontkoppeld hebben.
      await accounts.update({ token: versleutel(vernieuwing, cfg, context) })
        .eq("gebruiker", account.gebruiker).eq("token", account.token);
    }
    const antwoord = await graph<{ value: GraphBericht[]; "@odata.nextLink"?: string }>(
      `/me/messages?${query}`, toegang, 'outlook.body-content-type="text"',
    );
    const gekoppeld = await accounts.select("gebruiker").eq("gebruiker", account.gebruiker).eq("gekoppeld", account.gekoppeld).maybeSingle();
    if (gekoppeld.error || !gekoppeld.data) throw new Error("Outlook-koppeling is niet meer beschikbaar");
    return {
      berichten: antwoord.value
        .map((mail) => vertaalOutlookBericht(mail, leadEmail, account.email, account.naam, kijker === account.gebruiker))
        .filter((mail) => mail !== null),
      meer: Boolean(antwoord["@odata.nextLink"]),
    };
  }));
  const geladen = bronnen.flatMap((bron) => bron.status === "fulfilled" ? [bron.value] : []);
  const berichten = geladen.flatMap((bron) => bron.berichten)
    .sort((a, b) => Date.parse(b.tijd) - Date.parse(a.tijd));
  const uniek = new Map<string, (typeof berichten)[number]>();
  for (const bericht of berichten) {
    const actief = uniek.get(bericht.id);
    if (!actief || (!actief.link && bericht.link)) uniek.set(bericht.id, bericht);
  }
  return { berichten: [...uniek.values()].slice(0, 40), meer: uniek.size > 40 || geladen.some((bron) => bron.meer), mislukt: bronnen.length - geladen.length, mailboxen: bronnen.length };
}
