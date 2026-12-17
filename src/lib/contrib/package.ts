/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * "Give to another teacher": contributions travel in a signed Agir package (src/lib/agir).
 *
 * The contributions section is one file of the package, `contributions/agir-contributions.json`,
 * listed in the manifest with its SHA-256 like every other file, so the signature covers it. It
 * carries its own format name and version. It is deliberately not a new key of the manifest
 * itself: apps released before contributions parse the manifest with a schema that drops unknown
 * keys before checking the signature, so a new manifest key would make every new package look
 * forged to them. As a file, an old app checks it, finds no lesson or media in it and ignores it;
 * a newer file version is ignored here the same way, with a note.
 */
import { buildManifest, type AgirEnvelope } from "@/lib/agir/manifest";
import { isSound, openAgir, packAgir } from "@/lib/agir/pack";
import { signManifest, type SignatureStatus } from "@/lib/agir/sign";
import { parseContribution, type Contribution, type ContributionAuthor } from "@/engine/contrib/schema";
import { provenanceRefusal, type RefusalCode } from "@/content/schema/provenance.schema";

export const CONTRIBUTIONS_PATH = "contributions/agir-contributions.json";
export const CONTRIBUTIONS_FORMAT = "agir-contributions";
export const CONTRIBUTIONS_FILE_VERSION = 1;
/** At most this many contributions in one package. */
export const MAX_PACKAGE_CONTRIBUTIONS = 200;

export function contributionsFile(contributions: readonly Contribution[]): Uint8Array {
  return new TextEncoder().encode(JSON.stringify({ format: CONTRIBUTIONS_FORMAT, version: CONTRIBUTIONS_FILE_VERSION, contributions }));
}

export type ContributionsRead =
  | { status: "none" }
  | { status: "newer"; version: number }
  | { status: "bad" }
  | { status: "ok"; contributions: Contribution[]; rejected: string[][]; refusedCredits: RefusalCode[] };

/** Reads the contributions section of a package's (already verified) files. Nothing in it is trusted. */
export function readContributionsFile(files: ReadonlyMap<string, Uint8Array>): ContributionsRead {
  const bytes = files.get(CONTRIBUTIONS_PATH);
  if (!bytes) return { status: "none" };
  let data: unknown;
  try {
    data = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch {
    return { status: "bad" };
  }
  if (!data || typeof data !== "object" || (data as { format?: unknown }).format !== CONTRIBUTIONS_FORMAT) return { status: "bad" };
  const version = (data as { version?: unknown }).version;
  if (typeof version !== "number" || !Number.isInteger(version)) return { status: "bad" };
  if (version > CONTRIBUTIONS_FILE_VERSION) return { status: "newer", version };
  const list = (data as { contributions?: unknown }).contributions;
  if (!Array.isArray(list) || list.length > MAX_PACKAGE_CONTRIBUTIONS) return { status: "bad" };
  const contributions: Contribution[] = [];
  const rejected: string[][] = [];
  const refusedCredits = new Set<RefusalCode>();
  for (const item of list) {
    const parsed = parseContribution(item);
    if (parsed.ok) contributions.push(parsed.contribution);
    else {
      rejected.push(parsed.errors);
      // A new book or lesson refused for its credits: say why (the record travels inside it).
      const content = item && typeof item === "object" ? ((item as { lesson?: unknown; book?: unknown }).lesson ?? (item as { book?: unknown }).book) : undefined;
      for (const code of provenanceRefusal(content)) refusedCredits.add(code);
    }
  }
  return { status: "ok", contributions, rejected, refusedCredits: [...refusedCredits] };
}

export interface PackInput {
  title: Record<string, string>;
  author: ContributionAuthor;
  /** The device's signing key (base64url); see deviceAgirKey. */
  privateKey: string;
}

/** A signed package with the given contributions. */
export async function packContributions(contributions: readonly Contribution[], input: PackInput): Promise<{ zip: Uint8Array; envelope: AgirEnvelope }> {
  const files = new Map([[CONTRIBUTIONS_PATH, contributionsFile(contributions)]]);
  const manifest = await buildManifest({ title: input.title, author: { penName: input.author.penName, ...(input.author.teacherId ? { teacherId: input.author.teacherId } : {}) }, files });
  const envelope = await signManifest(manifest, input.privateKey, 0);
  return { zip: await packAgir(envelope, files), envelope };
}

export type OpenedContributions =
  | { ok: false; reason: "not-package" | "damaged" | "no-contributions" | "newer" | "bad" }
  | { ok: true; digest: string; penName: string; signature: SignatureStatus; signerFingerprint?: string; contributions: Contribution[]; rejected: number; refusedCredits: RefusalCode[] };

/** Opens a package for review: the package must be sound (every file intact, signature not broken). */
export async function openContributionPackage(zipBytes: Uint8Array): Promise<OpenedContributions> {
  const result = await openAgir(zipBytes);
  if (!result.ok) return { ok: false, reason: "not-package" };
  if (!isSound(result)) return { ok: false, reason: "damaged" };
  const read = readContributionsFile(result.files);
  if (read.status === "none") return { ok: false, reason: "no-contributions" };
  if (read.status === "newer") return { ok: false, reason: "newer" };
  if (read.status === "bad") return { ok: false, reason: "bad" };
  return {
    ok: true,
    digest: result.digest,
    penName: result.envelope.manifest.author.penName,
    signature: result.signature,
    signerFingerprint: result.signature === "valid" ? result.envelope.signature?.publicKey.slice(0, 10) : undefined,
    contributions: read.contributions,
    rejected: read.rejected.length,
    refusedCredits: read.refusedCredits,
  };
}
