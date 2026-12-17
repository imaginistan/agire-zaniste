/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * The Academy's learning record on this device (IndexedDB via idb-keyval, browser only): the
 * learner's key pair, the signed entries with their artefacts, the reviewers' signatures, the
 * micro-credentials made from them, and a few preferences. Nothing here talks to a server; the
 * record leaves the device only as a file the person exports themselves.
 */
import { del, get, set, update } from "idb-keyval";
import { z } from "zod";
import { sha256Hex } from "@/credentials/encoding";
import type { AcademyPayload } from "@/credentials/academy";
import { mergeReviews, signedEntrySchema, type SignedEntry, type SignedReview } from "@/engine/academy/record";
import { PUBLIC_KEY, publicKeyOf } from "@/engine/academy/signing";
import { generateAgirKey, type AgirKeyPair } from "@/lib/agir/sign";

const KEY = "academy:key";
const RECORD = "academy:record";
const PROFILE = "academy:profile";
const artefactKey = (sha256: string) => `academy:artefact:${sha256}`;

export interface LearningRecord {
  v: 1;
  /** The public key the record belongs to; set by the first entry or by an imported record. */
  learner: string | null;
  entries: SignedEntry[];
  reviews: SignedReview[];
  credentials: AcademyPayload[];
}

export interface AcademyProfile {
  /** Shown to reviewers and in credentials; never required to be a legal name. */
  penName?: string;
  /** Optional name for credentials; only its salted fingerprint is signed. */
  learnerName?: string;
  /** Long reading on a light ground. */
  paper?: boolean;
}

const emptyRecord = (): LearningRecord => ({ v: 1, learner: null, entries: [], reviews: [], credentials: [] });

export const EVENT = "academy-record-changed";
function changed() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(EVENT));
}

export async function getRecord(): Promise<LearningRecord> {
  return (await get<LearningRecord>(RECORD)) ?? emptyRecord();
}

export async function getLearnerKey(): Promise<AgirKeyPair | null> {
  return (await get<AgirKeyPair>(KEY)) ?? null;
}

export class AcademyKeyMissing extends Error {
  constructor() {
    super("academy: this record belongs to a key that is not on this device");
  }
}

/** The learner's key, created on first use. Refuses when the record here belongs to another key. */
export async function ensureLearnerKey(): Promise<AgirKeyPair> {
  const existing = await getLearnerKey();
  if (existing) return existing;
  const record = await getRecord();
  if (record.learner) throw new AcademyKeyMissing();
  const key = await generateAgirKey();
  await set(KEY, key);
  changed();
  return key;
}

export async function getProfile(): Promise<AcademyProfile> {
  return (await get<AcademyProfile>(PROFILE)) ?? {};
}

export async function updateProfile(patch: Partial<AcademyProfile>): Promise<AcademyProfile> {
  let next: AcademyProfile = {};
  await update<AcademyProfile>(PROFILE, (old) => (next = { ...(old ?? {}), ...patch }));
  changed();
  return next;
}

export async function getArtefact(sha256: string): Promise<string | undefined> {
  return get<string>(artefactKey(sha256));
}

async function keepArtefact(text: string): Promise<string> {
  const sha256 = await sha256Hex(text);
  await set(artefactKey(sha256), text);
  return sha256;
}

/** Adds a signed entry and keeps its artefact. */
export async function addEntry(entry: SignedEntry, artefactText: string): Promise<LearningRecord> {
  if ((await keepArtefact(artefactText)) !== entry.artefactSha256)
    throw new Error("academy: the artefact does not match its entry");
  let next = emptyRecord();
  await update<LearningRecord>(RECORD, (old) => {
    const record = old ?? emptyRecord();
    if (record.learner && record.learner !== entry.learner) throw new AcademyKeyMissing();
    next = {
      ...record,
      learner: entry.learner,
      entries: [
        ...record.entries.filter(
          (e) => !(e.programme === entry.programme && e.module === entry.module && e.evidence === entry.evidence),
        ),
        entry,
      ],
    };
    return next;
  });
  changed();
  return next;
}

export async function addReviews(reviews: SignedReview[]): Promise<LearningRecord> {
  let next = emptyRecord();
  await update<LearningRecord>(
    RECORD,
    (old) => (next = { ...(old ?? emptyRecord()), reviews: mergeReviews(old?.reviews ?? [], reviews) }),
  );
  changed();
  return next;
}

export async function addCredential(payload: AcademyPayload): Promise<LearningRecord> {
  let next = emptyRecord();
  await update<LearningRecord>(RECORD, (old) => {
    const record = old ?? emptyRecord();
    next = {
      ...record,
      credentials: [payload, ...record.credentials.filter((c) => c.credential.id !== payload.credential.id)],
    };
    return next;
  });
  changed();
  return next;
}

/* ---------- the key as a file ---------- */

export const keyFileSchema = z.strictObject({
  type: z.literal("academy-key"),
  v: z.literal(1),
  publicKey: z.string().regex(PUBLIC_KEY),
  privateKey: z.string().regex(PUBLIC_KEY),
});

export function keyFile(key: AgirKeyPair): string {
  return JSON.stringify({ type: "academy-key", v: 1, publicKey: key.publicKey, privateKey: key.privateKey }, null, 2);
}

export type KeyImport = "imported" | "same" | "invalid" | "conflict";

/**
 * Takes a key exported on another device. It is accepted when it is a real key pair and either
 * this device has no record yet, or the record here belongs to that very key.
 */
export async function importKeyFile(text: string): Promise<KeyImport> {
  let parsed: z.infer<typeof keyFileSchema>;
  try {
    parsed = keyFileSchema.parse(JSON.parse(text));
    if ((await publicKeyOf(parsed.privateKey)) !== parsed.publicKey) return "invalid";
  } catch {
    return "invalid";
  }
  const current = await getLearnerKey();
  if (current?.publicKey === parsed.publicKey) return "same";
  const record = await getRecord();
  if (record.learner && record.learner !== parsed.publicKey) return "conflict";
  if (current && record.entries.length > 0) return "conflict";
  await set(KEY, { publicKey: parsed.publicKey, privateKey: parsed.privateKey });
  changed();
  return "imported";
}

/* ---------- the record as a file ---------- */

export type RecordImport = "imported" | "conflict";

/** Merges a record exported from another device (already checked by its package). */
export async function importRecord(
  record: { learner: string; entries: SignedEntry[]; reviews: SignedReview[]; credentials: AcademyPayload[] },
  artefacts: Map<string, string>,
): Promise<RecordImport> {
  const current = await getRecord();
  const key = await getLearnerKey();
  if (
    (current.learner && current.learner !== record.learner) ||
    (key && key.publicKey !== record.learner && current.entries.length > 0)
  )
    return "conflict";
  if (key && key.publicKey !== record.learner) await del(KEY);
  for (const text of artefacts.values()) await keepArtefact(text);
  const bySig = new Map(
    [...current.entries, ...record.entries.filter((e) => signedEntrySchema.safeParse(e).success)].map((e) => [
      e.sig,
      e,
    ]),
  );
  const credentials = new Map([...record.credentials, ...current.credentials].map((c) => [c.credential.id, c]));
  await set(RECORD, {
    v: 1,
    learner: record.learner,
    entries: [...bySig.values()],
    reviews: mergeReviews(current.reviews, record.reviews),
    credentials: [...credentials.values()],
  } satisfies LearningRecord);
  changed();
  return "imported";
}

/** Every artefact the record's entries name, by hash. */
export async function recordArtefacts(record: LearningRecord): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  for (const entry of record.entries) {
    const text = await getArtefact(entry.artefactSha256);
    if (text !== undefined) out.set(entry.artefactSha256, text);
  }
  return out;
}
