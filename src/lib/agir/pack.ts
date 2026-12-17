/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Packs and opens Agir packages (zip). Opening treats the file as hostile until proven
 * otherwise: the envelope is validated, only listed files are read, each is cut off at the
 * size the manifest declares (so a decompression bomb cannot fill the phone), and every byte
 * is checked against the manifest before anything is handed to the app.
 */
import JSZip from "jszip";
import { AGIR_ENVELOPE_FILE, MAX_PACKAGE_BYTES, agirEnvelopeSchema, checkFiles, packageDigest, type AgirEnvelope, type FileProblem } from "@/lib/agir/manifest";
import { verifySignature, type SignatureStatus } from "@/lib/agir/sign";

/** Zip entries carry a date; a fixed one keeps time out of the package and makes packing repeatable. */
const FIXED_DATE = new Date(Date.UTC(1980, 0, 1));
/** The envelope itself is small; anything larger is not an Agir package. */
const MAX_ENVELOPE_BYTES = 2 * 1024 * 1024;

export async function packAgir(envelope: AgirEnvelope, files: Map<string, Uint8Array>): Promise<Uint8Array> {
  const checked = agirEnvelopeSchema.parse(envelope);
  const problems = await checkFiles(checked.manifest, files);
  if (problems.length > 0) throw new Error(`agir: the files do not match the manifest (${problems[0].kind}: ${problems[0].path})`);
  const zip = new JSZip();
  zip.file(AGIR_ENVELOPE_FILE, JSON.stringify(checked), { date: FIXED_DATE });
  for (const entry of checked.manifest.files) zip.file(entry.path, files.get(entry.path)!, { date: FIXED_DATE, createFolders: false });
  return zip.generateAsync({ type: "uint8array", compression: "DEFLATE", compressionOptions: { level: 6 } });
}

/** JSZip's documented streaming reader (ZipObject#internalStream); its typings leave it out. */
interface ZipStream {
  on(event: "data", listener: (chunk: Uint8Array) => void): ZipStream;
  on(event: "error", listener: (error: Error) => void): ZipStream;
  on(event: "end", listener: () => void): ZipStream;
  resume(): ZipStream;
  pause(): ZipStream;
}

/** Reads one zip entry, refusing to inflate more than `limit` bytes. */
function readLimited(file: JSZip.JSZipObject, limit: number): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    const chunks: Uint8Array[] = [];
    let total = 0;
    let settled = false;
    const stream = (file as unknown as { internalStream(type: "uint8array"): ZipStream }).internalStream("uint8array");
    stream
      .on("data", (chunk: Uint8Array) => {
        if (settled) return;
        total += chunk.length;
        if (total > limit) {
          settled = true;
          stream.pause();
          reject(new Error("agir: a file is larger than the package says"));
          return;
        }
        chunks.push(chunk);
      })
      .on("error", (error: Error) => {
        if (!settled) {
          settled = true;
          reject(error);
        }
      })
      .on("end", () => {
        if (settled) return;
        settled = true;
        const out = new Uint8Array(total);
        let offset = 0;
        for (const chunk of chunks) {
          out.set(chunk, offset);
          offset += chunk.length;
        }
        resolve(out);
      })
      .resume();
  });
}

export type OpenFailure = "not-a-zip" | "no-envelope" | "bad-envelope" | "too-large";

export type OpenResult =
  | { ok: false; reason: OpenFailure }
  | {
      ok: true;
      envelope: AgirEnvelope;
      /** SHA-256 of the manifest; draw the light signature from this. */
      digest: string;
      signature: SignatureStatus;
      /** Empty when every listed file arrived intact and nothing else is inside. */
      problems: FileProblem[];
      /** Only the files that match the manifest; damaged or unlisted ones are left out. */
      files: Map<string, Uint8Array>;
    };

/** True when the package may be lit: every file intact and the signature not broken. */
export function isSound(result: OpenResult): boolean {
  return result.ok && result.problems.length === 0 && result.signature !== "invalid";
}

export async function openAgir(zipBytes: Uint8Array): Promise<OpenResult> {
  if (zipBytes.length > MAX_PACKAGE_BYTES) return { ok: false, reason: "too-large" };
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(zipBytes);
  } catch {
    return { ok: false, reason: "not-a-zip" };
  }
  const envelopeFile = zip.file(AGIR_ENVELOPE_FILE);
  if (!envelopeFile) return { ok: false, reason: "no-envelope" };

  let envelope: AgirEnvelope;
  try {
    const text = new TextDecoder("utf-8", { fatal: true }).decode(await readLimited(envelopeFile, MAX_ENVELOPE_BYTES));
    envelope = agirEnvelopeSchema.parse(JSON.parse(text));
  } catch {
    return { ok: false, reason: "bad-envelope" };
  }

  const read = new Map<string, Uint8Array>();
  const oversized: FileProblem[] = [];
  for (const entry of envelope.manifest.files) {
    const file = zip.file(entry.path);
    if (!file || file.dir) continue;
    try {
      read.set(entry.path, await readLimited(file, entry.bytes));
    } catch {
      oversized.push({ kind: "size", path: entry.path });
    }
  }
  const listed = new Set(envelope.manifest.files.map((f) => f.path));
  const unlisted: FileProblem[] = Object.values(zip.files)
    .filter((f) => !f.dir && f.name !== AGIR_ENVELOPE_FILE && !listed.has(f.name))
    .map((f) => ({ kind: "unlisted", path: f.name }));

  const checked = (await checkFiles(envelope.manifest, read)).filter((p) => !(p.kind === "missing" && oversized.some((o) => o.path === p.path)));
  const problems = [...checked, ...oversized, ...unlisted];
  const damaged = new Set(problems.map((p) => p.path));
  const files = new Map([...read].filter(([path]) => !damaged.has(path)));
  return { ok: true, envelope, digest: await packageDigest(envelope.manifest), signature: await verifySignature(envelope), problems, files };
}
