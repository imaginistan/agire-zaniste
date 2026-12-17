/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * The Agir package: lessons, stories, sounds and pictures that travel from phone to phone
 * without the internet ("fire passed from hearth to hearth"). This module is the pure part:
 * the manifest, its digest, and the check of the files against it.
 *
 * A package is a zip with one `agir.json` (the envelope) and the files it lists.
 *  - The manifest names every file with its SHA-256 and size, the licence and the author's
 *    pen name. Its canonical JSON is what gets hashed (the package digest) and signed.
 *  - The envelope carries the manifest, an optional signature and the hop counter.
 *
 * Deliberately absent, to protect the people who make and carry packages: no timestamps, no
 * device or account identifiers, no location, no list of who held the package before. The
 * hop counter is a bare number outside the signed part: anyone can change it, so it is a
 * playful "this fire passed N hearths", never evidence.
 */
import { z } from "zod";
import { canonicalize, sha256Hex } from "@/credentials/encoding";
import { TEACHER_ID_PATTERN } from "@/lib/teacher-id";

export const AGIR_ENVELOPE_FILE = "agir.json";
export const MAX_PACKAGE_FILES = 2000;
/** Upper bound for the unpacked size of one package: 200 MiB. */
export const MAX_PACKAGE_BYTES = 200 * 1024 * 1024;
export const MAX_HOPS = 9999;

/** One path segment: letters, digits, "_", "-" and ".", never starting with "." (so no "." or ".."). */
const SAFE_SEGMENT = /^[A-Za-z0-9_-][A-Za-z0-9._-]{0,127}$/;

/**
 * A safe relative path with forward slashes, by allow-list: every segment matches SAFE_SEGMENT.
 * That rules out "..", leading slashes, backslashes, drive letters, control characters and
 * percent-encoding ("%2e%2e" would become ".." once a URL is normalised), so a hostile package
 * cannot reach outside its own folder.
 */
export function isSafePackagePath(path: string): boolean {
  if (path.length === 0 || path.length > 240) return false;
  if (path === AGIR_ENVELOPE_FILE) return false;
  return path.split("/").every((part) => SAFE_SEGMENT.test(part));
}

const fileEntrySchema = z.object({
  path: z.string().refine(isSafePackagePath, "not a safe relative path"),
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
  bytes: z.number().int().min(0),
});

export const agirManifestSchema = z
  .object({
    format: z.literal("agir-package"),
    schemaVersion: z.literal("1.0"),
    /** Title by language code; at least one. */
    title: z.record(z.string().min(2), z.string().min(1)).refine((t) => Object.keys(t).length > 0, "at least one title"),
    license: z.literal("CC-BY-SA-4.0"),
    author: z.object({
      /** A pen name or a collective name; never required to be a legal name. */
      penName: z.string().min(1).max(80),
      teacherId: z.string().regex(TEACHER_ID_PATTERN).optional(),
    }),
    files: z.array(fileEntrySchema).min(1).max(MAX_PACKAGE_FILES),
  })
  .superRefine((manifest, ctx) => {
    const seen = new Set<string>();
    let total = 0;
    for (const file of manifest.files) {
      const folded = file.path.toLowerCase();
      if (seen.has(folded)) ctx.addIssue({ code: "custom", message: `duplicate path: ${file.path}`, path: ["files"] });
      seen.add(folded);
      total += file.bytes;
    }
    if (total > MAX_PACKAGE_BYTES) ctx.addIssue({ code: "custom", message: "the package is larger than the allowed size", path: ["files"] });
  });
export type AgirManifest = z.infer<typeof agirManifestSchema>;

export const agirEnvelopeSchema = z.object({
  manifest: agirManifestSchema,
  signature: z
    .object({
      algorithm: z.literal("Ed25519"),
      /** The signer's public key, base64url. Shows that two packages come from the same hand. */
      publicKey: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
      value: z.string().regex(/^[A-Za-z0-9_-]{86}$/),
    })
    .optional(),
  hops: z.number().int().min(0).max(MAX_HOPS),
});
export type AgirEnvelope = z.infer<typeof agirEnvelopeSchema>;

export async function sha256HexOfBytes(bytes: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", bytes as BufferSource);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** The text that is hashed and signed: canonical JSON of the manifest (sorted keys, no spaces). */
export function manifestSigningText(manifest: AgirManifest): string {
  return canonicalize(manifest);
}

/** The package digest: what the light signature is drawn from. */
export function packageDigest(manifest: AgirManifest): Promise<string> {
  return sha256Hex(manifestSigningText(manifest));
}

export interface ManifestInput {
  title: Record<string, string>;
  author: AgirManifest["author"];
  files: Map<string, Uint8Array>;
}

/** Builds a manifest for the given files; paths are sorted so the same content gives the same digest. */
export async function buildManifest(input: ManifestInput): Promise<AgirManifest> {
  const paths = [...input.files.keys()].sort();
  const files = [];
  for (const path of paths) {
    const bytes = input.files.get(path)!;
    files.push({ path, sha256: await sha256HexOfBytes(bytes), bytes: bytes.length });
  }
  return agirManifestSchema.parse({
    format: "agir-package",
    schemaVersion: "1.0",
    title: input.title,
    license: "CC-BY-SA-4.0",
    author: input.author,
    files,
  });
}

export type FileProblem =
  | { kind: "missing"; path: string }
  | { kind: "unlisted"; path: string }
  | { kind: "size"; path: string }
  | { kind: "changed"; path: string };

/** Compares the files in hand with the manifest. An empty list means every file is intact. */
export async function checkFiles(manifest: AgirManifest, files: Map<string, Uint8Array>): Promise<FileProblem[]> {
  const problems: FileProblem[] = [];
  const listed = new Set(manifest.files.map((f) => f.path));
  for (const entry of manifest.files) {
    const bytes = files.get(entry.path);
    if (!bytes) problems.push({ kind: "missing", path: entry.path });
    else if (bytes.length !== entry.bytes) problems.push({ kind: "size", path: entry.path });
    else if ((await sha256HexOfBytes(bytes)) !== entry.sha256) problems.push({ kind: "changed", path: entry.path });
  }
  for (const path of files.keys()) if (!listed.has(path)) problems.push({ kind: "unlisted", path });
  return problems;
}

/** The envelope as it is handed on: the same package, one hearth further. */
export function passOn(envelope: AgirEnvelope): AgirEnvelope {
  return { ...envelope, hops: Math.min(envelope.hops + 1, MAX_HOPS) };
}
