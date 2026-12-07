import { BIJLAGE_MAX } from "./lead-dossier";

const signatures: Record<string, number[]> = {
  pdf: [0x25, 0x50, 0x44, 0x46, 0x2d],
  jpg: [0xff, 0xd8, 0xff],
  jpeg: [0xff, 0xd8, 0xff],
  png: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
  docx: [0x50, 0x4b, 0x03, 0x04],
  xlsx: [0x50, 0x4b, 0x03, 0x04],
  pptx: [0x50, 0x4b, 0x03, 0x04],
};

export async function leesBijlage(file: unknown) {
  if (!(file instanceof File) || file.size < 1 || file.size > BIJLAGE_MAX) return null;
  const ruw = file.name.replace(/[\u0000-\u001f\u007f/\\]/g, "_").trim();
  const naam = Array.from(ruw).slice(-160).join("");
  const ext = naam.match(/\.([a-z0-9]+)$/i)?.[1]?.toLowerCase();
  if (!ext) return null;
  const inhoud = await file.arrayBuffer();
  const begin = new Uint8Array(inhoud, 0, Math.min(8192, inhoud.byteLength));
  if (ext === "eml") {
    const kop = new TextDecoder().decode(begin).split(/\r?\n\r?\n/, 1)[0] ?? "";
    if (!/^From:\s*\S/im.test(kop) || !/^(?:To|Date|Message-ID|Subject):\s*\S/im.test(kop)) return null;
  } else if (!Object.hasOwn(signatures, ext) || !signatures[ext].every((b, i) => begin[i] === b)) {
    return null;
  }
  return { naam, inhoud };
}
