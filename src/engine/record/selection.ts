/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Sharing part of a living record, and checking it with no server.
 *
 * Selective disclosure. Every entry carries its own signature, so any subset still verifies
 * entry by entry. On top, the person signs an *index* when they share: the hashes of exactly the
 * chosen entries, in log order, each with exactly the witness signatures that travel with it, and
 * the name or pen-name they chose to show. The index makes the selection one signed whole: an
 * entry, a witness or an attachment added, removed or swapped after sharing breaks it. The hash
 * chain is checked wherever two shared entries are neighbours in the log (consecutive `seq`);
 * across a gap only the order is checked, so leaving entries out never breaks verification and
 * reveals nothing about what was left out except that `seq` numbers skip.
 *
 * States. "self-signed": every signature and link holds, nobody else signed. "witnessed": the
 * same, and at least one witness other than the person co-signed at least one entry. "tampered":
 * the file is shaped like a record but a signature, hash or link does not hold. "invalid": it is
 * not a record at all. None of them says what the work is worth.
 */
import { canonicalize, compressToBase64Url, decompressFromBase64Url, sha256Hex } from "@/credentials/encoding";
import { signInDomain, verifyInDomain } from "@/engine/academy/signing";
import {
  INDEX_DOMAIN,
  entryHash,
  verifyEntrySignature,
  verifyWitnessSignature,
  witnessHash,
  type CurrentEntry,
} from "@/engine/record/log";
import {
  LIMITS,
  RECORD_VERSION,
  SHARED_FORMAT,
  indexBodySchema,
  sharedRecordSchema,
  type IndexBody,
  type SharedRecord,
  type SignedEntry,
  type SignedIndex,
  type SignedWitness,
} from "@/engine/record/schema";

/* ---------- building ---------- */

export interface SelectionInput {
  /** The chosen current entries (withdrawn ones are refused). */
  chosen: readonly CurrentEntry[];
  key: { publicKey: string; privateKey: string };
  holder?: string;
  day: string;
  /** Evidence texts by hash, attached to a file when small enough; never put into a link. */
  evidence?: ReadonlyMap<string, string>;
}

export async function buildSelection(input: SelectionInput): Promise<SharedRecord> {
  const chosen = [...input.chosen].sort((a, b) => a.entry.seq - b.entry.seq);
  if (chosen.length === 0) throw new Error("record: nothing was chosen");
  if (chosen.length > LIMITS.selection) throw new Error("record: too many entries for one selection");
  if (chosen.some((c) => c.withdrawn || c.entry.learner !== input.key.publicKey))
    throw new Error("record: only the person's own, not withdrawn entries can be shared");
  const witnesses: SignedWitness[] = [];
  const items: IndexBody["items"] = [];
  for (const c of chosen) {
    const hashes: string[] = [];
    for (const w of c.witnesses.slice(0, LIMITS.witnessesPerEntry)) {
      hashes.push(await witnessHash(w));
      witnesses.push(w);
    }
    items.push({ entry: c.hash, witnesses: hashes });
  }
  const holder = input.holder?.trim() || undefined;
  const body = indexBodySchema.parse({
    v: RECORD_VERSION,
    type: "record-selection",
    learner: input.key.publicKey,
    ...(holder ? { holder } : {}),
    day: input.day,
    items,
  });
  const index: SignedIndex = { ...body, sig: await signInDomain(INDEX_DOMAIN, body, input.key.privateKey) };
  const attachments: Record<string, string> = {};
  let total = 0;
  for (const c of chosen) {
    const sha = c.entry.evidence?.sha256;
    const text = sha ? input.evidence?.get(sha) : undefined;
    if (!sha || text === undefined || text.length > LIMITS.attachment || total + text.length > LIMITS.attachments)
      continue;
    attachments[sha] = text;
    total += text.length;
  }
  return sharedRecordSchema.parse({
    type: SHARED_FORMAT,
    v: RECORD_VERSION,
    index,
    entries: chosen.map((c) => c.entry),
    witnesses,
    ...(Object.keys(attachments).length ? { attachments } : {}),
  });
}

/** The same selection without attached evidence: what goes into a link. */
export function forLink(shared: SharedRecord): SharedRecord {
  const { attachments: _attachments, ...rest } = shared;
  void _attachments;
  return rest;
}

/* ---------- verifying ---------- */

export type SharedStatus = "self-signed" | "witnessed" | "tampered" | "invalid";

export type SharedProblem =
  | "index-signature"
  | "entry-missing"
  | "entry-extra"
  | "entry-signature"
  | "entry-learner"
  | "order"
  | "chain"
  | "witness-missing"
  | "witness-extra"
  | "witness-signature"
  | "witness-target"
  | "attachment";

export interface VerifiedEntry {
  entry: SignedEntry;
  hash: string;
  /** The witnesses that hold for this entry, one per distinct key, the person's own left out. */
  witnesses: SignedWitness[];
  /** Whether the attached evidence (if any) matches the entry's hash. */
  attachment: "matches" | "absent" | "mismatch";
  /** The entry this one revises or withdraws is also in the selection. */
  refersShown: boolean;
  problems: SharedProblem[];
}

export interface SharedVerification {
  status: SharedStatus;
  learner: string | null;
  holder: string | null;
  day: string | null;
  entries: VerifiedEntry[];
  /** Distinct witness keys across the whole selection (never the person's own). */
  witnessKeys: number;
  problems: SharedProblem[];
}

const invalid = (): SharedVerification => ({
  status: "invalid",
  learner: null,
  holder: null,
  day: null,
  entries: [],
  witnessKeys: 0,
  problems: [],
});

function indexBodyOf(index: SignedIndex): IndexBody {
  const { sig: _sig, ...body } = index;
  void _sig;
  return body;
}

export async function verifyShared(raw: unknown): Promise<SharedVerification> {
  const parsed = sharedRecordSchema.safeParse(raw);
  if (!parsed.success) return invalid();
  const shared = parsed.data;
  const { index } = shared;
  const learner = index.learner;
  const problems = new Set<SharedProblem>();
  if (!(await verifyInDomain(INDEX_DOMAIN, indexBodyOf(index), index.sig, learner))) problems.add("index-signature");

  const entriesByHash = new Map<string, SignedEntry>();
  for (const e of shared.entries) entriesByHash.set(await entryHash(e), e);
  const witnessesByHash = new Map<string, SignedWitness>();
  for (const w of shared.witnesses) witnessesByHash.set(await witnessHash(w), w);

  const listedEntries = new Set(index.items.map((i) => i.entry));
  const listedWitnesses = new Set(index.items.flatMap((i) => i.witnesses));
  if ([...entriesByHash.keys()].some((h) => !listedEntries.has(h)) || entriesByHash.size !== shared.entries.length)
    problems.add("entry-extra");
  if ([...witnessesByHash.keys()].some((h) => !listedWitnesses.has(h))) problems.add("witness-extra");

  const usedAttachments = new Set<string>();
  const verified: VerifiedEntry[] = [];
  const allWitnessKeys = new Set<string>();
  let previous: { entry: SignedEntry; hash: string } | null = null;
  for (const item of index.items) {
    const entry = entriesByHash.get(item.entry);
    if (!entry) {
      problems.add("entry-missing");
      continue;
    }
    const own = new Set<SharedProblem>();
    if (entry.learner !== learner) own.add("entry-learner");
    if (!(await verifyEntrySignature(entry))) own.add("entry-signature");
    if (previous) {
      if (entry.seq <= previous.entry.seq) own.add("order");
      else if (entry.seq === previous.entry.seq + 1 && entry.prev !== previous.hash) own.add("chain");
    }
    const keys = new Set<string>();
    const good: SignedWitness[] = [];
    for (const h of item.witnesses) {
      const w = witnessesByHash.get(h);
      if (!w) {
        own.add("witness-missing");
        continue;
      }
      if (w.entry !== item.entry || w.learner !== learner) own.add("witness-target");
      else if (!(await verifyWitnessSignature(w))) own.add("witness-signature");
      else if (w.witness !== learner && !keys.has(w.witness)) {
        keys.add(w.witness);
        allWitnessKeys.add(w.witness);
        good.push(w);
      }
    }
    let attachment: VerifiedEntry["attachment"] = "absent";
    const sha = entry.evidence?.sha256;
    const text = sha ? shared.attachments?.[sha] : undefined;
    if (sha && text !== undefined) {
      usedAttachments.add(sha);
      attachment = (await sha256Hex(text)) === sha ? "matches" : "mismatch";
      if (attachment === "mismatch") own.add("attachment");
    }
    for (const p of own) problems.add(p);
    verified.push({
      entry,
      hash: item.entry,
      witnesses: good,
      attachment,
      refersShown: !!entry.refers && listedEntries.has(entry.refers.entry),
      problems: [...own],
    });
    previous = { entry, hash: item.entry };
  }
  // Entries the index does not list are shown too, as broken: a changed entry no longer has the hash it was listed under.
  for (const [hash, entry] of entriesByHash) {
    if (listedEntries.has(hash)) continue;
    const own: SharedProblem[] = ["entry-extra"];
    if (!(await verifyEntrySignature(entry))) own.push("entry-signature");
    verified.push({ entry, hash, witnesses: [], attachment: "absent", refersShown: false, problems: own });
  }
  if (Object.keys(shared.attachments ?? {}).some((sha) => !usedAttachments.has(sha))) problems.add("attachment");

  const list = [...problems];
  return {
    status: list.length > 0 ? "tampered" : allWitnessKeys.size > 0 ? "witnessed" : "self-signed",
    learner,
    holder: index.holder ?? null,
    day: index.day,
    entries: verified,
    witnessKeys: allWitnessKeys.size,
    problems: list,
  };
}

/* ---------- carrying ---------- */

/** The selection as a /verify#r=… fragment, or null when it is too large for a link. */
export async function encodeForLink(shared: SharedRecord): Promise<string | null> {
  const encoded = await compressToBase64Url(JSON.stringify(forLink(shared)));
  return encoded.length <= LIMITS.link ? encoded : null;
}

export async function decodeFromLink(encoded: string): Promise<unknown> {
  if (encoded.length > LIMITS.decodeEncoded || !/^[A-Za-z0-9_-]+$/.test(encoded)) throw new Error("not a record link");
  return JSON.parse(await decompressFromBase64Url(encoded, LIMITS.inflated));
}

export function recordVerificationUrl(origin: string, encoded: string): string {
  return `${origin.replace(/\/$/, "")}/verify#r=${encoded}`;
}

/** A shared file's text, pretty-printed, and its fingerprint (what a printout shows when no link fits). */
export async function sharedFile(shared: SharedRecord): Promise<{ text: string; fingerprint: string }> {
  return { text: JSON.stringify(shared, null, 2), fingerprint: await sha256Hex(canonicalize(shared)) };
}

/** Reads a shared file's text; anything too large or not JSON is simply not a record. */
export function parseSharedText(text: string): unknown {
  if (text.length > LIMITS.file) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/* ---------- printing ---------- */

/**
 * What a printout's code carries: the verify link when it is short enough for a QR code that a
 * phone reads from paper, otherwise the file's fingerprint (the reader asks for the file and
 * compares).
 */
export function printCode(
  url: string | null,
  fingerprint: string,
): { kind: "link"; text: string } | { kind: "fingerprint"; text: string } {
  return url && url.length <= LIMITS.qrUrl
    ? { kind: "link", text: url }
    : { kind: "fingerprint", text: `sha256:${fingerprint}` };
}

/** The first and last year of a set of entries, for a printout's heading. */
export function yearSpan(entries: readonly { day: string }[]): { from: string; to: string } | null {
  if (entries.length === 0) return null;
  const years = entries.map((e) => e.day.slice(0, 4)).sort();
  return { from: years[0], to: years.at(-1)! };
}
