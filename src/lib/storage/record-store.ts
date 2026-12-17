/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * The living record on this device (IndexedDB via idb-keyval, browser only). The log is derived
 * from the stores the app already keeps (progress, garden, posters, drafts, contributions,
 * narration, the Academy) and signed with the person's own key, the same key the Academy uses,
 * so one person has one key and one record from their first lesson on. Nothing here talks to a
 * server: a record leaves the device only when the person exports or shares it.
 *
 * Small evidence texts are kept beside the log (record:evidence:<sha256>) so a shared file can
 * attach them even after a draft has changed; large media stay where they are and are referred
 * to by hash.
 */
import { get, keys, set, update } from "idb-keyval";
import { sha256Hex } from "@/credentials/encoding";
import type { OpenBadgeCredential } from "@/credentials/types";
import type { AcademyProgramme } from "@/content/schema/academy.schema";
import type { Curriculum } from "@/content/schema/lesson.schema";
import { lessonSchema } from "@/content/schema/lesson.schema";
import { describe as describeContribution } from "@/engine/contrib/describe";
import { gameSchema, templates, type TemplateTexts } from "@/engine/blocks/game";
import { sceneSchema } from "@/engine/animation";
import { parseGarden } from "@/engine/garden";
import { dayOf } from "@/engine/academy/signing";
import {
  academyCandidates,
  contributionCandidates,
  diplomaCandidates,
  filmCandidates,
  gameCandidates,
  gardenCandidates,
  lessonCandidates,
  moduleCandidates,
  narrationCandidates,
  posterCandidates,
  studioLessonCandidates,
  type AdapterContext,
  type DiplomaNote,
  type LessonInfo,
  type RecordingInfo,
} from "@/engine/record/adapters";
import {
  addWitness,
  appendDrafts,
  currentEntries,
  entryHash,
  makeWitness,
  mergeLogs,
  planEntries,
  verifyEntrySignature,
  withdrawalDraft,
  type Candidate,
  type CurrentEntry,
  type Draft,
} from "@/engine/record/log";
import {
  LIMITS,
  RECORD_VERSION,
  emptyLog,
  recordLogSchema,
  witnessFileSchema,
  witnessRequestSchema,
  type RecordLog,
  type SignedEntry,
  type SignedWitness,
  type WitnessRole,
} from "@/engine/record/schema";
import { buildSelection } from "@/engine/record/selection";
import { UI_LOCALES } from "@/i18n/config";
import { translatorFor } from "@/i18n/messages";
import { sha256HexOfBytes } from "@/lib/agir/manifest";
import type { AgirKeyPair } from "@/lib/agir/sign";
import {
  AcademyKeyMissing,
  ensureLearnerKey,
  getArtefact,
  getLearnerKey,
  getProfile,
  getRecord,
} from "@/lib/storage/academy-store";
import { loadLog as loadContributions } from "@/lib/storage/contrib-store";
import { loadDraft } from "@/lib/storage/draft-store";
import { listPosters } from "@/lib/storage/poster-store";
import { getAllProgress } from "@/lib/storage/progress-store";
import { readBox } from "@/lib/storage/radio-store";
import { getNarration, narrationKeys } from "@/lib/storage/narration-store";

const LOG_KEY = "record:log";
const DIPLOMAS_KEY = "record:diplomas";
const evidenceKey = (sha256: string) => `record:evidence:${sha256}`;
export const RECORD_EVENT = "living-record-changed";

function changed() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(RECORD_EVENT));
}

export async function getLog(): Promise<RecordLog> {
  const parsed = recordLogSchema.safeParse(await get(LOG_KEY));
  return parsed.success ? parsed.data : emptyLog();
}

export async function getEvidenceText(sha256: string): Promise<string | undefined> {
  return get<string>(evidenceKey(sha256));
}

/* ---------- appending, one writer at a time ---------- */

/** Runs `work` alone across this device's tabs where the browser can (Web Locks), else directly. */
async function alone<T>(work: () => Promise<T>): Promise<T> {
  if (typeof navigator !== "undefined" && navigator.locks) return navigator.locks.request("living-record", work);
  return work();
}

class LogMoved extends Error {}

/** Signs drafts onto the log as it is now; retries if another writer moved the log meanwhile. */
async function append(makeDrafts: (log: RecordLog) => Promise<Draft[]>, key: AgirKeyPair): Promise<RecordLog> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const base = await getLog();
    const drafts = await makeDrafts(base);
    if (drafts.length === 0) return base;
    const next = await appendDrafts(base, drafts, key);
    try {
      await update(LOG_KEY, (stored) => {
        const now = recordLogSchema.safeParse(stored);
        const length = now.success ? now.data.entries.length : 0;
        if (length !== base.entries.length) throw new LogMoved();
        return next;
      });
      changed();
      return next;
    } catch (error) {
      if (!(error instanceof LogMoved)) throw error;
    }
  }
  throw new Error("record: the log kept changing while it was being written");
}

export type KeyState = { ok: true; key: AgirKeyPair } | { ok: false };

/** The person's key, made on first use; refused when the log or the Academy record here belongs to another key. */
export async function recordKey(): Promise<KeyState> {
  try {
    const key = await ensureLearnerKey();
    const log = await getLog();
    if (log.learner && log.learner !== key.publicKey) return { ok: false };
    return { ok: true, key };
  } catch (error) {
    if (error instanceof AcademyKeyMissing) return { ok: false };
    throw error;
  }
}

/* ---------- collecting ---------- */

/** What the page knows from the server side (static content), handed to the adapters. */
export interface CollectInput {
  uiLang: string;
  t: AdapterContext["t"];
  lessons: LessonInfo[];
  curricula: Curriculum[];
  programmes: AcademyProgramme[];
  bookTitles: Record<string, string>;
  langOf: (language: string) => string | undefined;
  languageName: (language: string) => string;
  wordText: (language: string, id: string) => string | undefined;
  /** The interface locale, for the contributions' own descriptions. */
  locale: string;
  now?: Date;
}

function templateTexts(t: (key: string) => string): TemplateTexts {
  return {
    collectTitle: t("game.tpl.collect.title"),
    collectEat: t("game.tpl.collect.eat"),
    cheer: t("game.tpl.cheer"),
    beesTitle: t("game.tpl.bees.title"),
    beesSting: t("game.tpl.bees.sting"),
    beesStar: t("game.tpl.bees.star"),
    robotTitle: t("game.tpl.robot.title"),
    robotWall: t("game.tpl.robot.wall"),
  };
}

async function recordings(): Promise<RecordingInfo[]> {
  const out: RecordingInfo[] = [];
  for (const key of await narrationKeys("")) {
    if (!/^(book|video|radio):/.test(key)) continue;
    const narration = await getNarration(key);
    if (!narration?.blob) continue;
    const bytes = new Uint8Array(await narration.blob.arrayBuffer());
    out.push({ key, sha256: await sha256HexOfBytes(bytes), bytes: bytes.length });
  }
  return out;
}

async function gardens() {
  const out = [];
  for (const key of (await keys()).map(String)) {
    if (!key.startsWith("garden:")) continue;
    out.push({ language: key.slice("garden:".length), garden: parseGarden(await get(key)) });
  }
  return out;
}

/** Reads every source on the device as candidates. Each adapter that fails is left out, never fatal. */
export async function readCandidates(input: CollectInput): Promise<Candidate[]> {
  const today = dayOf(input.now ?? new Date());
  const ctx: AdapterContext = { uiLang: input.uiLang, t: input.t, today };
  const academy = await getRecord().catch(() => null);
  const artefacts = new Map<string, string>();
  for (const e of academy?.entries ?? []) {
    const text = await getArtefact(e.artefactSha256).catch(() => undefined);
    if (text !== undefined) artefacts.set(e.artefactSha256, text);
  }
  const progress = await getAllProgress().catch(() => []);
  const box = await readBox().catch(() => []);
  const draft = await loadDraft().catch(() => undefined);
  const studioLesson = draft?.lesson ? lessonSchema.safeParse(draft.lesson) : null;
  const film = sceneSchema.safeParse(await get("media-studio:draft").catch(() => undefined));
  const game = gameSchema.safeParse(await get("game-maker:draft").catch(() => undefined));
  const contributions = await loadContributions().catch(() => ({ entries: [] }));
  const diplomaNotes = await get<DiplomaNote[]>(DIPLOMAS_KEY).catch(() => undefined);
  const allTemplates = UI_LOCALES.flatMap((l) => templates(templateTexts(translatorFor(l))));

  const sources: Promise<Candidate[]>[] = [
    lessonCandidates(progress, input.lessons, ctx),
    moduleCandidates(input.curricula, progress, input.lessons, input.langOf, ctx),
    diplomaCandidates(Array.isArray(diplomaNotes) ? diplomaNotes : [], ctx),
    gardens().then((g) => gardenCandidates(g, input.wordText, input.languageName, input.langOf, ctx)),
    listPosters().then((p) => posterCandidates(p, input.wordText, input.langOf, ctx)),
    filmCandidates(film.success ? film.data : null, ctx),
    gameCandidates(game.success ? game.data : null, allTemplates, ctx),
    studioLessonCandidates(studioLesson?.success ? studioLesson.data : null, input.langOf, ctx),
    contributionCandidates(contributions.entries, (c) => describeContribution(c, input.locale).headline, ctx),
    recordings().then((r) =>
      narrationCandidates(
        r,
        {
          book: (language, id) => input.bookTitles[`${language}/${id}`],
          radio: (id) => box.find((b) => b.id === id)?.title,
        },
        ctx,
      ),
    ),
    academyCandidates(
      academy?.entries ?? [],
      academy?.credentials ?? [],
      input.programmes,
      (sha) => artefacts.get(sha),
      ctx,
    ),
  ];
  const settled = await Promise.allSettled(sources);
  return settled.flatMap((s) => (s.status === "fulfilled" ? s.value : []));
}

export type CollectResult = { state: "ok"; added: number } | { state: "key-missing" };

/**
 * Brings the record up to date with the device, idempotently: only new work and changed evidence
 * become new entries. Nothing is sent anywhere.
 */
export async function collect(input: CollectInput): Promise<CollectResult> {
  return alone(async () => {
    const candidates = await readCandidates(input);
    const before = await getLog();
    if ((await planEntries(before, candidates)).length === 0) return { state: "ok", added: 0 };
    const key = await recordKey();
    if (!key.ok) return { state: "key-missing" };
    for (const c of candidates)
      if (c.evidenceText !== undefined && c.evidenceText.length <= LIMITS.attachment)
        await set(evidenceKey(c.evidence.sha256), c.evidenceText);
    const after = await append((log) => planEntries(log, candidates), key.key);
    if (after.entries.length > before.entries.length) changed();
    return { state: "ok", added: after.entries.length - before.entries.length };
  });
}

/* ---------- withdrawing ---------- */

export async function withdraw(hash: string, now: Date = new Date()): Promise<"withdrawn" | "key-missing" | "unknown"> {
  return alone(async () => {
    const key = await recordKey();
    if (!key.ok) return "key-missing";
    const log = await getLog();
    let target: SignedEntry | undefined;
    for (const e of log.entries) if ((await entryHash(e)) === hash) target = e;
    if (!target || target.evidence === null) return "unknown";
    const found = target;
    await append(async (current) => {
      const last = [...current.entries]
        .reverse()
        .find((e) => e.source.app === found.source.app && e.source.ref === found.source.ref);
      return last?.refers?.as === "withdraws" ? [] : [await withdrawalDraft(last ?? found, dayOf(now))];
    }, key.key);
    return "withdrawn";
  });
}

/* ---------- diplomas issued on this device ---------- */

/** Remembers a diploma issued here (the credential only: it carries a salted fingerprint, never the name). */
export async function noteDiploma(credential: OpenBadgeCredential, now: Date = new Date()): Promise<void> {
  await update<DiplomaNote[]>(DIPLOMAS_KEY, (old) => {
    const list = Array.isArray(old) ? old : [];
    return list.some((d) => d.credential.id === credential.id)
      ? list
      : [...list, { credential, day: dayOf(now) }].slice(-200);
  });
}

/* ---------- witnesses ---------- */

/** The file a person hands to someone who saw their work. */
export async function witnessRequestFile(entry: SignedEntry): Promise<string> {
  const evidence = entry.evidence ? await getEvidenceText(entry.evidence.sha256) : undefined;
  return JSON.stringify(
    witnessRequestSchema.parse({
      type: "record-witness-request",
      v: RECORD_VERSION,
      entry,
      ...(evidence !== undefined && evidence.length <= LIMITS.attachment ? { evidence } : {}),
    }),
    null,
    2,
  );
}

export type OpenedRequest =
  | { ok: true; entry: SignedEntry; evidence: string | null; evidenceMatches: boolean | null }
  | { ok: false; reason: "not-request" | "signature" };

export async function openWitnessRequest(text: string): Promise<OpenedRequest> {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, reason: "not-request" };
  }
  const parsed = witnessRequestSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, reason: "not-request" };
  if (!(await verifyEntrySignature(parsed.data.entry))) return { ok: false, reason: "signature" };
  const evidence = parsed.data.evidence ?? null;
  return {
    ok: true,
    entry: parsed.data.entry,
    evidence,
    evidenceMatches:
      evidence === null || !parsed.data.entry.evidence
        ? null
        : (await sha256Hex(evidence)) === parsed.data.entry.evidence.sha256,
  };
}

/** Signs as a witness with this device's own key; refuses to sign one's own work. */
export async function witnessFile(
  entry: SignedEntry,
  role: WitnessRole,
  penName: string | undefined,
  now: Date = new Date(),
): Promise<{ ok: true; text: string } | { ok: false; reason: "own-work" | "key-missing" }> {
  const key = await recordKey();
  if (!key.ok) return { ok: false, reason: "key-missing" };
  if (key.key.publicKey === entry.learner) return { ok: false, reason: "own-work" };
  const fallbackName = (await getProfile()).penName;
  const witness = await makeWitness({
    entry,
    witness: { ...key.key, penName: penName?.trim() || fallbackName },
    role,
    day: dayOf(now),
  });
  return { ok: true, text: JSON.stringify({ type: "record-witness", v: RECORD_VERSION, witness }, null, 2) };
}

export type WitnessImport = "added" | "same" | "not-ours" | "invalid" | "self";

export async function importWitness(text: string): Promise<WitnessImport> {
  let witness: SignedWitness;
  try {
    witness = witnessFileSchema.parse(JSON.parse(text)).witness;
  } catch {
    return "invalid";
  }
  return alone(async () => {
    const log = await getLog();
    const { log: next, result } = await addWitness(log, witness);
    if (result === "added") {
      await set(LOG_KEY, next);
      changed();
    }
    return result;
  });
}

/* ---------- sharing ---------- */

export async function current(): Promise<CurrentEntry[]> {
  return currentEntries(await getLog());
}

/** Builds a signed selection of the chosen entries, attaching evidence texts kept on the device. */
export async function shareSelection(hashes: readonly string[], holder: string | undefined, now: Date = new Date()) {
  const key = await getLearnerKey();
  if (!key) throw new AcademyKeyMissing();
  const chosen = (await current()).filter((c) => hashes.includes(c.hash));
  const evidence = new Map<string, string>();
  for (const c of chosen) {
    const sha = c.entry.evidence?.sha256;
    const text = sha ? await getEvidenceText(sha) : undefined;
    if (sha && text !== undefined) evidence.set(sha, text);
  }
  return buildSelection({ chosen, key, holder, day: dayOf(now), evidence });
}

/* ---------- backup (inside the Academy's record package) ---------- */

/** The log and its kept evidence, for the record package (src/lib/storage/academy-packages.ts). */
export async function logForBackup(): Promise<{ log: RecordLog; evidence: Map<string, string> }> {
  const log = await getLog();
  const evidence = new Map<string, string>();
  for (const e of log.entries) {
    const sha = e.evidence?.sha256;
    const text = sha ? await getEvidenceText(sha) : undefined;
    if (sha && text !== undefined) evidence.set(sha, text);
  }
  return { log, evidence };
}

/** Restores a log from a backup: merged when it is the same chain, refused when it is another. */
export async function restoreLog(
  restored: RecordLog,
  evidence: ReadonlyMap<string, string>,
): Promise<"restored" | "conflict" | "empty"> {
  if (restored.entries.length === 0) return "empty";
  return alone(async () => {
    const merged = await mergeLogs(await getLog(), restored);
    if (!merged) return "conflict";
    for (const [sha, text] of evidence) if ((await sha256Hex(text)) === sha) await set(evidenceKey(sha), text);
    await set(LOG_KEY, merged);
    changed();
    return "restored";
  });
}
