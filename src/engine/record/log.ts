/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * The living record's log, pure: hashing and signing entries, the hash chain, witness
 * signatures, planning what to append from the activity on the device, and the "current" view
 * (newest entry per source, withdrawals honoured). Entries are never rewritten: a revision or a
 * withdrawal is a new entry that refers to the old one by its hash.
 *
 * Signatures reuse the Academy's Ed25519 primitives (src/engine/academy/signing.ts) under their
 * own domains ("agire-zaniste/record/<purpose>/v1"), so a record signature can never be replayed
 * as an Academy entry, review or Agir package, nor the other way round.
 */
import { canonicalize, sha256Hex } from "@/credentials/encoding";
import { signInDomain, verifyInDomain } from "@/engine/academy/signing";
import {
  RECORD_VERSION,
  entryBodySchema,
  signedEntrySchema,
  signedWitnessSchema,
  witnessBodySchema,
  type EntryBody,
  type Evidence,
  type Outcome,
  type RecordKind,
  type RecordLog,
  type RecordSource,
  type SignedEntry,
  type SignedWitness,
  type WitnessBody,
  type WitnessRole,
} from "@/engine/record/schema";

export const ENTRY_DOMAIN = "agire-zaniste/record/entry/v1" as const;
export const WITNESS_DOMAIN = "agire-zaniste/record/witness/v1" as const;
export const INDEX_DOMAIN = "agire-zaniste/record/index/v1" as const;

/* ---------- hashing and signing ---------- */

function withoutSig<T extends { sig: string }>(signed: T): Omit<T, "sig"> {
  const { sig: _sig, ...body } = signed;
  void _sig;
  return body;
}

/** An entry's identity: the SHA-256 of the whole signed entry. The next entry's `prev` is this. */
export function entryHash(entry: SignedEntry): Promise<string> {
  return sha256Hex(canonicalize(entry));
}

export function witnessHash(witness: SignedWitness): Promise<string> {
  return sha256Hex(canonicalize(witness));
}

export async function signEntry(body: EntryBody, privateKey: string): Promise<SignedEntry> {
  const checked = entryBodySchema.parse(body);
  return signedEntrySchema.parse({ ...checked, sig: await signInDomain(ENTRY_DOMAIN, checked, privateKey) });
}

export function verifyEntrySignature(entry: SignedEntry): Promise<boolean> {
  return verifyInDomain(ENTRY_DOMAIN, withoutSig(entry), entry.sig, entry.learner);
}

export async function signWitness(body: WitnessBody, privateKey: string): Promise<SignedWitness> {
  const checked = witnessBodySchema.parse(body);
  return { ...checked, sig: await signInDomain(WITNESS_DOMAIN, checked, privateKey) };
}

export function verifyWitnessSignature(witness: SignedWitness): Promise<boolean> {
  return verifyInDomain(WITNESS_DOMAIN, withoutSig(witness), witness.sig, witness.witness);
}

/* ---------- what an adapter proposes ---------- */

/** One piece of work as an adapter sees it in an existing store; not yet signed. */
export interface Candidate {
  source: RecordSource;
  kind: RecordKind;
  title: { text: string; lang?: string };
  outcomes: Outcome[];
  evidence: Evidence;
  /** The evidence itself when it is small text (kept on the device beside the record). */
  evidenceText?: string;
  day: string;
  /**
   * How this piece of work was written down before it changed shape (levels replaced age folders,
   * docs/DECISIONS.md #69): the source it was filed under and the digests its evidence had. An
   * entry already in the log under that old form counts as this one, so nothing is repeated or
   * revised only because the way of writing it changed.
   */
  earlier?: { source?: RecordSource; evidence: readonly string[] };
}

export const sourceKey = (s: RecordSource) => `${s.app}:${s.ref}`;

/** Unsigned entry content: everything but the learner, position and chain link. */
export type Draft = Omit<EntryBody, "v" | "learner" | "seq" | "prev">;

/**
 * What to append so the log reflects the candidates: a new source is added, a source whose
 * evidence changed gets a revision that refers to its newest entry, and a source the person
 * withdrew is never added again. Running it twice on the same data appends nothing the second
 * time (idempotent). Order is deterministic: by day, then by source.
 */
export async function planEntries(log: RecordLog, candidates: readonly Candidate[]): Promise<Draft[]> {
  const latest = new Map<string, SignedEntry>();
  for (const entry of log.entries) latest.set(sourceKey(entry.source), entry);
  const seen = new Set<string>();
  const drafts: Draft[] = [];
  const sorted = [...candidates].sort((a, b) =>
    a.day !== b.day ? (a.day < b.day ? -1 : 1) : sourceKey(a.source) < sourceKey(b.source) ? -1 : 1,
  );
  for (const c of sorted) {
    const key = sourceKey(c.source);
    if (seen.has(key)) continue;
    seen.add(key);
    const last = latest.get(key) ?? (c.earlier?.source ? latest.get(sourceKey(c.earlier.source)) : undefined);
    const base = {
      day: c.day,
      kind: c.kind,
      source: c.source,
      title: c.title,
      outcomes: c.outcomes,
      evidence: c.evidence,
    };
    if (!last) drafts.push(base);
    else if (last.refers?.as === "withdraws") continue;
    else if (last.evidence?.sha256 === c.evidence.sha256 || (last.evidence && c.earlier?.evidence.includes(last.evidence.sha256))) continue;
    else
      drafts.push({
        ...base,
        day: c.day < last.day ? last.day : c.day,
        refers: { entry: await entryHash(last), as: "revises" },
      });
  }
  return drafts;
}

/** Signs drafts onto the end of the log, one after another, each linked to the one before. */
export async function appendDrafts(
  log: RecordLog,
  drafts: readonly Draft[],
  key: { publicKey: string; privateKey: string },
): Promise<RecordLog> {
  if (log.learner && log.learner !== key.publicKey) throw new Error("record: this log belongs to another key");
  const entries = [...log.entries];
  for (const draft of drafts) {
    const last = entries.at(-1);
    entries.push(
      await signEntry(
        {
          v: RECORD_VERSION,
          learner: key.publicKey,
          seq: (last?.seq ?? 0) + 1,
          prev: last ? await entryHash(last) : null,
          ...draft,
        },
        key.privateKey,
      ),
    );
  }
  return { ...log, learner: entries.length ? key.publicKey : log.learner, entries };
}

/** A withdrawal of an entry: the same source and title, no evidence, no outcomes. */
export async function withdrawalDraft(entry: SignedEntry, day: string): Promise<Draft> {
  return {
    day,
    kind: entry.kind,
    source: entry.source,
    title: entry.title,
    outcomes: [],
    evidence: null,
    refers: { entry: await entryHash(entry), as: "withdraws" },
  };
}

/* ---------- checking a whole log ---------- */

export type LogProblem = "signature" | "chain" | "learner" | "order";

/** Checks every signature and every link of a log; an empty list means it is intact. */
export async function checkLog(log: RecordLog): Promise<{ seq: number; problem: LogProblem }[]> {
  const problems: { seq: number; problem: LogProblem }[] = [];
  let prevHash: string | null = null;
  let prevSeq = 0;
  for (const entry of log.entries) {
    if (entry.learner !== log.learner) problems.push({ seq: entry.seq, problem: "learner" });
    if (entry.seq !== prevSeq + 1) problems.push({ seq: entry.seq, problem: "order" });
    if (entry.prev !== prevHash) problems.push({ seq: entry.seq, problem: "chain" });
    if (!(await verifyEntrySignature(entry))) problems.push({ seq: entry.seq, problem: "signature" });
    prevHash = await entryHash(entry);
    prevSeq = entry.seq;
  }
  return problems;
}

/**
 * Merges a log restored from a backup into the one on this device. Both must belong to the same
 * key; the longer intact chain wins when they share a beginning (a backup is an earlier copy of
 * the same chain), witnesses are merged by hash. Returns null when they cannot be merged.
 */
export async function mergeLogs(here: RecordLog, restored: RecordLog): Promise<RecordLog | null> {
  if ((await checkLog(restored)).length > 0) return null;
  if (here.learner && restored.learner && here.learner !== restored.learner) return null;
  const shorter = here.entries.length <= restored.entries.length ? here : restored;
  const longer = shorter === here ? restored : here;
  for (let i = 0; i < shorter.entries.length; i++)
    if ((await entryHash(shorter.entries[i])) !== (await entryHash(longer.entries[i]))) return null;
  const witnesses = new Map<string, SignedWitness>();
  for (const w of [...here.witnesses, ...restored.witnesses]) witnesses.set(await witnessHash(w), w);
  return {
    v: RECORD_VERSION,
    learner: here.learner ?? restored.learner,
    entries: longer.entries,
    witnesses: [...witnesses.values()],
  };
}

/* ---------- the current view ---------- */

export interface CurrentEntry {
  entry: SignedEntry;
  hash: string;
  /** Earlier entries of the same source this one revises (oldest first). */
  history: SignedEntry[];
  withdrawn: boolean;
  /** Valid witness signatures for exactly this entry, one per distinct key, the learner's own left out. */
  witnesses: SignedWitness[];
}

/** The newest entry of every source, newest day first; withdrawn sources are marked, not hidden. */
export async function currentEntries(log: RecordLog): Promise<CurrentEntry[]> {
  const bySource = new Map<string, SignedEntry[]>();
  for (const entry of log.entries) {
    const key = sourceKey(entry.source);
    bySource.set(key, [...(bySource.get(key) ?? []), entry]);
  }
  const out: CurrentEntry[] = [];
  for (const chain of bySource.values()) {
    const withdrawn = chain.at(-1)!.refers?.as === "withdraws";
    const shown = withdrawn ? [...chain].reverse().find((e) => e.evidence !== null) : chain.at(-1);
    if (!shown) continue;
    const hash = await entryHash(shown);
    out.push({
      entry: shown,
      hash,
      history: chain.slice(0, chain.indexOf(shown)),
      withdrawn,
      witnesses: await witnessesFor(hash, shown.learner, log.witnesses),
    });
  }
  return out.sort((a, b) =>
    a.entry.day !== b.entry.day ? (a.entry.day < b.entry.day ? 1 : -1) : b.entry.seq - a.entry.seq,
  );
}

/** Witness signatures that hold for one entry: valid, about this hash and learner, one per key, not the learner's. */
export async function witnessesFor(
  hash: string,
  learner: string,
  witnesses: readonly SignedWitness[],
): Promise<SignedWitness[]> {
  const keys = new Set<string>();
  const out: SignedWitness[] = [];
  for (const w of witnesses) {
    if (w.entry !== hash || w.learner !== learner || w.witness === learner || keys.has(w.witness)) continue;
    if (!(await verifyWitnessSignature(w))) continue;
    keys.add(w.witness);
    out.push(w);
  }
  return out;
}

/** Groups current entries by calendar year, newest year first. */
export function byYear<T extends { entry: { day: string } }>(items: readonly T[]): { year: string; items: T[] }[] {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const year = item.entry.day.slice(0, 4);
    groups.set(year, [...(groups.get(year) ?? []), item]);
  }
  return [...groups.entries()].sort(([a], [b]) => (a < b ? 1 : -1)).map(([year, list]) => ({ year, items: list }));
}

/* ---------- witnessing ---------- */

export interface WitnessInput {
  entry: SignedEntry;
  witness: { publicKey: string; privateKey: string; penName?: string };
  role: WitnessRole;
  day: string;
}

/**
 * A witness co-signs the hash of exactly one entry: "I saw this work and that it is this
 * person's". The entry's own signature must hold first, and nobody witnesses their own work.
 */
export async function makeWitness(input: WitnessInput): Promise<SignedWitness> {
  if (!signedEntrySchema.safeParse(input.entry).success || !(await verifyEntrySignature(input.entry)))
    throw new Error("record: the entry's own signature does not hold");
  if (input.witness.publicKey === input.entry.learner) throw new Error("record: nobody witnesses their own work");
  if (input.entry.evidence === null) throw new Error("record: a withdrawal cannot be witnessed");
  const penName = input.witness.penName?.trim() || undefined;
  return signWitness(
    {
      v: RECORD_VERSION,
      entry: await entryHash(input.entry),
      learner: input.entry.learner,
      witness: input.witness.publicKey,
      role: input.role,
      ...(penName ? { penName } : {}),
      day: input.day,
    },
    input.witness.privateKey,
  );
}

/** Adds a witness signature to the log when it holds for an entry of this log. */
export async function addWitness(
  log: RecordLog,
  witness: SignedWitness,
): Promise<{ log: RecordLog; result: "added" | "same" | "not-ours" | "invalid" | "self" }> {
  if (!signedWitnessSchema.safeParse(witness).success || !(await verifyWitnessSignature(witness)))
    return { log, result: "invalid" };
  if (witness.learner !== log.learner) return { log, result: "not-ours" };
  if (witness.witness === log.learner) return { log, result: "self" };
  let found = false;
  for (const entry of log.entries) if ((await entryHash(entry)) === witness.entry) found = true;
  if (!found) return { log, result: "not-ours" };
  const hash = await witnessHash(witness);
  for (const w of log.witnesses) if ((await witnessHash(w)) === hash) return { log, result: "same" };
  return { log: { ...log, witnesses: [...log.witnesses, witness] }, result: "added" };
}
