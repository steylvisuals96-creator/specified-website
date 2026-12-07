import "server-only";
import { AwsClient } from "aws4fetch";

/**
 * Cloudflare R2: de bucket is privé. Niets is rechtstreeks opvraagbaar; beelden
 * gaan naar buiten via /m/[id], dat een kortlevende ondertekende link geeft.
 */
const ACCOUNT = process.env.R2_ACCOUNT_ID ?? "";
const BUCKET = process.env.R2_BUCKET ?? "";

export const r2Ingesteld = () =>
  Boolean(ACCOUNT && BUCKET && process.env.R2_ACCESS_KEY_ID && process.env.R2_SECRET_ACCESS_KEY);

let client: AwsClient | null = null;
function r2() {
  if (!r2Ingesteld()) throw new Error("R2 is niet ingesteld (R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET).");
  client ??= new AwsClient({
    accessKeyId: process.env.R2_ACCESS_KEY_ID!,
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!,
    service: "s3",
    region: "auto",
  });
  return client;
}

const adres = (sleutel: string) =>
  `https://${ACCOUNT}.r2.cloudflarestorage.com/${BUCKET}/${sleutel.split("/").map(encodeURIComponent).join("/")}`;

/** `prive`: voor persoonsgegevens zoals cv's; niets mag ze onderweg bewaren. */
export async function zetBestand(sleutel: string, inhoud: ArrayBuffer, type: string, signal?: AbortSignal, opties: { prive?: boolean } = {}) {
  const res = await r2().fetch(adres(sleutel), {
    method: "PUT",
    body: inhoud,
    signal,
    headers: { "content-type": type, "cache-control": opties.prive ? "private, no-store" : "public, max-age=31536000, immutable" },
  });
  if (!res.ok) throw new Error(`R2 weigerde de upload (${res.status}).`);
}

export async function verwijderBestand(sleutel: string, signal?: AbortSignal) {
  const res = await r2().fetch(adres(sleutel), { method: "DELETE", signal });
  if (!res.ok && res.status !== 404) throw new Error(`R2 weigerde het verwijderen (${res.status}).`);
}

/** Ondertekende leeslink, standaard een uur geldig. */
export async function ondertekendeLink(sleutel: string, seconden = 3600, downloadNaam?: string): Promise<string> {
  const url = new URL(adres(sleutel));
  url.searchParams.set("X-Amz-Expires", String(seconden));
  if (downloadNaam) {
    const naam = encodeURIComponent(downloadNaam).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16)}`);
    url.searchParams.set("response-content-disposition", `attachment; filename*=UTF-8''${naam}`);
    url.searchParams.set("response-cache-control", "private, no-store");
  }
  const ondertekend = await r2().sign(url.toString(), { method: "GET", aws: { signQuery: true } });
  return ondertekend.url;
}
