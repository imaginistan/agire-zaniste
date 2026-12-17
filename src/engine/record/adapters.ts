/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Adapters: what the app already keeps on the device, read as candidate record entries. Pure;
 * the store (src/lib/storage/record-store.ts) reads IndexedDB and hands the plain data in. The
 * existing stores stay the source: an adapter never changes them, and running one twice on the
 * same data gives the same candidates (planEntries then appends nothing).
 *
 * Which kind each source is:
 *  - learned:   a finished lesson, a finished module, a diploma, words grown in the garden,
 *               an Academy reading, an Academy micro-credential;
 *  - made:      a poster, a film, a game, an Academy assignment;
 *  - shared:    narration recorded for others (book pages, video tracks, the radio's box), and
 *               contributions that share words, voices or translations;
 *  - taught:    a lesson written in the studio, a new lesson contributed;
 *  - developed: contributions that change the school (lesson edits, lesson orders, games, wishes).
 *
 * What is never copied: stars, scores, attempts, durations, or any number about how well or how
 * long. Outcomes are copied from the definition that states them (a lesson's description, a
 * module's lessons, an Academy module's outcomes, the app's own description of an activity), each
 * with its source.
 */
import { canonicalize, sha256Hex, utf8 } from "@/credentials/encoding";
import type { AcademyPayload } from "@/credentials/academy";
import type { OpenBadgeCredential } from "@/credentials/types";
import type { AcademyProgramme } from "@/content/schema/academy.schema";
import type { Curriculum, Lesson } from "@/content/schema/lesson.schema";
import { legacyOfLevel, levelKey, type Level } from "@/content/schema/levels";
import { pickText } from "@/content/schema/track.schema";
import type { SignedEntry as AcademyEntry } from "@/engine/academy/record";
import type { Game } from "@/engine/blocks/game";
import type { Scene } from "@/engine/animation";
import type { Contribution } from "@/engine/contrib/schema";
import { STAGES, type Garden } from "@/engine/garden";
import { canonicalPoster, type Poster } from "@/engine/poster";
import { moduleCompletion, type LessonProgress } from "@/engine/progress";
import type { Candidate } from "@/engine/record/log";
import { LIMITS, type Excerpt, type Outcome, type RecordKind } from "@/engine/record/schema";

/** Translates the app's own activity texts (record.source.*, record.outcome.*). */
export type Text = (key: string, vars?: Record<string, string | number>) => string;

export interface AdapterContext {
  /** The interface locale the texts are written in (its BCP-47 tag). */
  uiLang: string;
  t: Text;
  /** Today, YYYY-MM-DD: the day a piece of work with no date of its own is first recorded. */
  today: string;
}

/* ---------- helpers ---------- */

const clip = (text: string, max: number) => {
  const flat = text.replace(/\s+/g, " ").trim();
  return flat.length <= max ? flat : `${flat.slice(0, max - 1).trimEnd()}…`;
};

/** A one-line title; falls back to the app's own name for the activity when empty. */
function title(text: string | undefined, fallback: string, lang?: string): { text: string; lang?: string } {
  const value = clip(text ?? "", LIMITS.title);
  return value ? { text: value, ...(lang ? { lang } : {}) } : { text: clip(fallback, LIMITS.title) };
}

function activityOutcome(ctx: AdapterContext, activity: string): Outcome {
  return {
    text: clip(ctx.t(`record.outcome.${activity}`), LIMITS.outcome),
    lang: ctx.uiLang,
    from: { type: "activity", ref: activity },
  };
}

/** Evidence as canonical JSON: its hash, its size, and the text itself to keep beside the record. */
async function jsonEvidence(value: unknown, excerpt?: Excerpt) {
  const text = canonicalize(value);
  return {
    evidence: {
      sha256: await sha256Hex(text),
      media: "json" as const,
      bytes: utf8(text).length,
      ...(excerpt ? { excerpt } : {}),
    },
    evidenceText: text,
  };
}

const dayOf = (iso: string | undefined, fallback: string) =>
  iso && /^\d{4}-\d{2}-\d{2}/.test(iso) ? iso.slice(0, 10) : fallback;

function textExcerpt(words: string[], lang?: string): Excerpt | undefined {
  const text = clip(words.filter(Boolean).join(" · "), LIMITS.excerptText);
  return text ? { type: "text", text, ...(lang ? { lang } : {}) } : undefined;
}

/* ---------- lessons and modules ---------- */

/** What the app knows of a lesson, with the title and description already in the reader's language when available. */
export interface LessonInfo {
  language: string;
  id: string;
  level: Level;
  title: string;
  titleLang: string;
  description: string;
  descriptionLang: string;
}

const lessonRef = (language: string, id: string) => `${language}/${id}`;

function lessonOutcome(info: LessonInfo): Outcome | null {
  const text = clip(info.description, LIMITS.outcome);
  return text
    ? { text, lang: info.descriptionLang, from: { type: "lesson", ref: lessonRef(info.language, info.id) } }
    : null;
}

/** A finished lesson is "learned". Its evidence names the lesson only: never stars, scores or attempts. */
export async function lessonCandidates(
  progress: readonly LessonProgress[],
  lessons: readonly LessonInfo[],
  ctx: AdapterContext,
): Promise<Candidate[]> {
  const byRef = new Map(lessons.map((l) => [lessonRef(l.language, l.id), l]));
  const out: Candidate[] = [];
  for (const p of progress) {
    const info = byRef.get(lessonRef(p.language, p.lessonId));
    const outcome = info ? lessonOutcome(info) : null;
    out.push({
      source: { app: "lesson", ref: lessonRef(p.language, p.lessonId) },
      kind: "learned",
      title: title(info?.title, ctx.t("record.source.lesson", { id: p.lessonId }), info?.titleLang),
      outcomes: outcome ? [outcome] : [],
      day: dayOf(p.completedAt, ctx.today),
      ...(await jsonEvidence({
        type: "lesson-finished",
        language: p.language,
        level: p.level,
        lesson: p.lessonId,
      })),
      earlier: { evidence: [(await jsonEvidence({ type: "lesson-finished", language: p.language, ageGroup: legacyOfLevel(p.level), lesson: p.lessonId })).evidence.sha256] },
    });
  }
  return out;
}

/** A module whose every lesson is finished (the diploma's own rule, moduleCompletion) is "learned". */
export async function moduleCandidates(
  curricula: readonly Curriculum[],
  progress: readonly LessonProgress[],
  lessons: readonly LessonInfo[],
  langOf: (language: string) => string | undefined,
  ctx: AdapterContext,
): Promise<Candidate[]> {
  const byRef = new Map(lessons.map((l) => [lessonRef(l.language, l.id), l]));
  const out: Candidate[] = [];
  for (const curriculum of curricula) {
    for (const m of moduleCompletion(curriculum, [...progress])) {
      if (!m.complete || m.total === 0) continue;
      const group = curriculum.levels[levelKey(m.level) as "1" | "2" | "3"]!;
      const days = progress
        .filter((p) => p.language === curriculum.language && m.lessonIds.includes(p.lessonId))
        .map((p) => dayOf(p.completedAt, ctx.today));
      const outcomes = m.lessonIds
        .map((id) => byRef.get(lessonRef(curriculum.language, id)))
        .flatMap((info) => (info ? [lessonOutcome(info)] : []))
        .filter((o): o is Outcome => o !== null)
        .slice(0, LIMITS.outcomes);
      out.push({
        source: { app: "module", ref: `${curriculum.language}/${m.level}` },
        kind: "learned",
        title: title(group.title, ctx.t("record.source.module"), langOf(curriculum.language)),
        outcomes,
        day: days.sort().at(-1) ?? ctx.today,
        ...(await jsonEvidence({
          type: "module-finished",
          language: curriculum.language,
          level: m.level,
          lessons: [...m.lessonIds],
        })),
        earlier: {
          source: { app: "module", ref: `${curriculum.language}/${legacyOfLevel(m.level)}` },
          evidence: [(await jsonEvidence({ type: "module-finished", language: curriculum.language, ageGroup: legacyOfLevel(m.level), lessons: [...m.lessonIds] })).evidence.sha256],
        },
      });
    }
  }
  return out;
}

/* ---------- diplomas ---------- */

export interface DiplomaNote {
  credential: OpenBadgeCredential;
  day: string;
}

/** A diploma issued on this device is "learned"; its evidence is the credential (name-free: only a salted fingerprint). */
export async function diplomaCandidates(notes: readonly DiplomaNote[], ctx: AdapterContext): Promise<Candidate[]> {
  const out: Candidate[] = [];
  for (const { credential, day } of notes) {
    // Format 1 credentials carried stars and scores; the record never takes those in.
    if (
      credential.credentialSubject.achievement["ext:lessons"]?.some(
        (l) => l.stars !== undefined || l.bestScore !== undefined || l.maxScore !== undefined,
      )
    )
      continue;
    const achievement = credential.credentialSubject.achievement;
    out.push({
      source: { app: "diploma", ref: clip(credential.id, LIMITS.ref) },
      kind: "learned",
      title: title(achievement.name, ctx.t("record.source.diploma")),
      outcomes: achievement.description
        ? [
            {
              text: clip(achievement.description, LIMITS.outcome),
              lang: "en",
              from: { type: "diploma", ref: clip(credential.id, LIMITS.ref) },
            },
          ]
        : [],
      day: dayOf(day, ctx.today),
      ...(await jsonEvidence(credential)),
    });
  }
  return out;
}

/* ---------- the garden and posters ---------- */

const FLOWER = STAGES.indexOf("flower");

/** Words that reached the flower in a language's garden are "learned"; the words themselves are the excerpt. */
export async function gardenCandidates(
  gardens: readonly { language: string; garden: Garden }[],
  wordText: (language: string, id: string) => string | undefined,
  languageName: (language: string) => string,
  langOf: (language: string) => string | undefined,
  ctx: AdapterContext,
): Promise<Candidate[]> {
  const out: Candidate[] = [];
  for (const { language, garden } of gardens) {
    const words = Object.entries(garden)
      .filter(([, plant]) => plant.stage >= FLOWER)
      .map(([id]) => id)
      .sort();
    if (words.length === 0) continue;
    out.push({
      source: { app: "garden", ref: language },
      kind: "learned",
      title: title(
        ctx.t("record.source.garden", { language: languageName(language) }),
        ctx.t("record.source.garden", { language }),
      ),
      outcomes: [activityOutcome(ctx, "garden")],
      day: ctx.today,
      ...(await jsonEvidence(
        { type: "garden-words", language, words },
        textExcerpt(
          words.map((id) => wordText(language, id) ?? ""),
          langOf(language),
        ),
      )),
    });
  }
  return out;
}

/** A saved poster is "made". Its evidence is the poster itself (the same canonical text its light signature is drawn from). */
export async function posterCandidates(
  posters: readonly { id: string; poster: Poster }[],
  wordText: (language: string, id: string) => string | undefined,
  langOf: (language: string) => string | undefined,
  ctx: AdapterContext,
): Promise<Candidate[]> {
  const out: Candidate[] = [];
  for (const { id, poster } of posters) {
    if (poster.items.length === 0) continue;
    const text = canonicalPoster(poster);
    const words = poster.items.filter((i) => i.kind === "word").map((i) => wordText(poster.language, i.wordId) ?? "");
    const excerpt = textExcerpt(words, langOf(poster.language));
    out.push({
      source: { app: "poster", ref: id },
      kind: "made",
      title: title(ctx.t("record.source.poster"), ctx.t("record.source.poster")),
      outcomes: [activityOutcome(ctx, "poster")],
      day: ctx.today,
      evidence: {
        sha256: await sha256Hex(text),
        media: "json",
        bytes: utf8(text).length,
        ...(excerpt ? { excerpt } : {}),
      },
      evidenceText: text,
    });
  }
  return out;
}

/* ---------- the media studio, the game maker, the studio ---------- */

/** The media studio's film is "made" once it has an actor or a voice clip. */
export async function filmCandidates(scene: Scene | null, ctx: AdapterContext): Promise<Candidate[]> {
  if (!scene || (scene.actors.length === 0 && scene.clips.length === 0)) return [];
  return [
    {
      source: { app: "film", ref: scene.id },
      kind: "made",
      title: title(scene.title, ctx.t("record.source.film")),
      outcomes: [activityOutcome(ctx, "film")],
      day: ctx.today,
      ...(await jsonEvidence(scene)),
    },
  ];
}

const gameShape = (g: Game) => canonicalize({ player: g.player, things: g.things, rules: g.rules });

/** The game maker's game is "made" unless it is still exactly one of the templates (whatever its title). */
export async function gameCandidates(
  game: Game | null,
  templates: readonly Game[],
  ctx: AdapterContext,
): Promise<Candidate[]> {
  if (!game || (game.things.length === 0 && game.rules.length === 0)) return [];
  if (templates.some((tpl) => gameShape(tpl) === gameShape(game))) return [];
  return [
    {
      source: { app: "game", ref: game.id },
      kind: "made",
      title: title(game.title, ctx.t("record.source.game")),
      outcomes: [activityOutcome(ctx, "game")],
      day: ctx.today,
      ...(await jsonEvidence(game)),
    },
  ];
}

/** A lesson written in the teacher studio is "taught"; its outcome is the lesson's own description. */
export async function studioLessonCandidates(
  lesson: Lesson | null,
  langOf: (language: string) => string | undefined,
  ctx: AdapterContext,
): Promise<Candidate[]> {
  if (!lesson || lesson.items.length === 0) return [];
  const ref = `${lesson.language}/${lesson.id}`;
  const description = clip(lesson.description ?? "", LIMITS.outcome);
  return [
    {
      source: { app: "studio-lesson", ref },
      kind: "taught",
      title: title(lesson.title, ctx.t("record.source.studioLesson"), langOf(lesson.language)),
      outcomes: description
        ? [{ text: description, lang: langOf(lesson.language), from: { type: "lesson", ref } }]
        : [activityOutcome(ctx, "studio-lesson")],
      day: ctx.today,
      ...(await jsonEvidence(lesson)),
    },
  ];
}

/* ---------- contributions ---------- */

export const CONTRIBUTION_KIND: Record<Contribution["kind"], RecordKind> = {
  "lesson-new": "taught",
  "lesson-edit": "developed",
  translation: "shared",
  lexicon: "shared",
  recording: "shared",
  curriculum: "developed",
  game: "developed",
  wish: "developed",
  // A book brought into a language is given to its readers, like a translation.
  "book-new": "shared",
};

/** A contribution kept on this device and made here (not received) is recorded by its kind. */
export async function contributionCandidates(
  kept: readonly { contribution: Contribution; origin: "mine" | "received"; state: "kept" | "undone" }[],
  headline: (c: Contribution) => string,
  ctx: AdapterContext,
): Promise<Candidate[]> {
  const out: Candidate[] = [];
  for (const { contribution: c, origin, state } of kept) {
    if (origin !== "mine" || state !== "kept") continue;
    out.push({
      source: { app: "contribution", ref: c.id },
      kind: CONTRIBUTION_KIND[c.kind],
      title: title(headline(c), ctx.t("record.source.contribution"), ctx.uiLang),
      outcomes: [{ ...activityOutcome(ctx, `contribution-${c.kind}`), from: { type: "contribution", ref: c.kind } }],
      day: dayOf(c.createdAt, ctx.today),
      ...(await jsonEvidence(c)),
    });
  }
  return out;
}

/* ---------- narration ---------- */

/** A recording on the device, by its narration key, with the SHA-256 and size of its audio. */
export interface RecordingInfo {
  key: string;
  sha256: string;
  bytes: number;
}

/**
 * Narration is "shared": a voice recorded for others. A book's pages are one entry (the evidence
 * lists each page's audio by hash; the audio stays on the device), a video's language track one
 * entry, each recording of the radio's box one entry. Media-studio clips belong to their film.
 */
export async function narrationCandidates(
  recordings: readonly RecordingInfo[],
  names: { book: (language: string, bookId: string) => string | undefined; radio: (id: string) => string | undefined },
  ctx: AdapterContext,
): Promise<Candidate[]> {
  const books = new Map<string, RecordingInfo[]>();
  const out: Candidate[] = [];
  for (const r of [...recordings].sort((a, b) => (a.key < b.key ? -1 : 1))) {
    const book = /^book:([^/]+)\/([^/]+)\/p\d+$/.exec(r.key);
    if (book) {
      const k = `${book[1]}/${book[2]}`;
      books.set(k, [...(books.get(k) ?? []), r]);
      continue;
    }
    const video = /^video:([^/]+)\/([^/]+)$/.exec(r.key);
    const radio = /^radio:([a-z0-9]+)$/.exec(r.key);
    if (!video && !radio) continue;
    out.push({
      source: { app: "narration", ref: clip(r.key, LIMITS.ref) },
      kind: "shared",
      title: video
        ? title(
            ctx.t("record.source.videoTrack", { video: video[1], language: video[2] }),
            ctx.t("record.source.narration"),
          )
        : title(names.radio(radio![1]), ctx.t("record.source.radio")),
      outcomes: [activityOutcome(ctx, "narration")],
      day: ctx.today,
      evidence: { sha256: r.sha256, media: "audio", bytes: r.bytes },
    });
  }
  for (const [k, pages] of books) {
    const [language, bookId] = k.split("/");
    out.push({
      source: { app: "narration", ref: clip(`book:${k}`, LIMITS.ref) },
      kind: "shared",
      title: title(
        ctx.t("record.source.bookNarration", { book: names.book(language, bookId) ?? bookId }),
        ctx.t("record.source.narration"),
      ),
      outcomes: [activityOutcome(ctx, "narration")],
      day: ctx.today,
      ...(await jsonEvidence({
        type: "book-narration",
        language,
        book: bookId,
        pages: pages.map((p) => ({ key: p.key, sha256: p.sha256 })),
      })),
    });
  }
  return out;
}

/* ---------- the Academy ---------- */

/**
 * Academy entries: a reading is "learned", an assignment "made"; the evidence is the very
 * artefact the Academy entry signed (same SHA-256). A micro-credential is "learned"; its
 * outcomes are the module's own, its evidence the credential.
 */
export async function academyCandidates(
  entries: readonly AcademyEntry[],
  credentials: readonly AcademyPayload[],
  programmes: readonly AcademyProgramme[],
  artefact: (sha256: string) => string | undefined,
  ctx: AdapterContext,
): Promise<Candidate[]> {
  const out: Candidate[] = [];
  const pick = (text: Record<string, string>) =>
    pickText(text as { en: string }, ctx.uiLang.split("-")[0] === "tr" ? "tr" : ctx.uiLang);
  for (const e of entries) {
    const programme = programmes.find((p) => p.id === e.programme);
    const mod = programme?.modules.find((m) => m.id === e.module);
    const item = mod?.evidence.find((x) => x.id === e.evidence);
    if (!mod || !item || item.kind === "assessment") continue;
    const name = pick(item.title);
    const text = artefact(e.artefactSha256);
    const ref = `${e.programme}/${e.module}`;
    out.push({
      source: { app: "academy-entry", ref: `${ref}/${e.evidence}` },
      kind: item.kind === "reading" ? "learned" : "made",
      title: title(name.text, ctx.t("record.source.academy"), name.lang),
      outcomes: mod.outcomes.slice(0, LIMITS.outcomes).map((o) => {
        const p = pick(o);
        return { text: clip(p.text, LIMITS.outcome), lang: p.lang, from: { type: "academy-module" as const, ref } };
      }),
      day: e.day,
      evidence: { sha256: e.artefactSha256, media: "json", bytes: text === undefined ? 0 : utf8(text).length },
      ...(text !== undefined ? { evidenceText: text } : {}),
    });
  }
  for (const payload of credentials) {
    const c = payload.credential;
    const mc = c["ext:microCredential"];
    const ref = `${c["ext:programme"].id}/${c["ext:module"].id}`;
    out.push({
      source: { app: "academy-credential", ref: clip(c.id, LIMITS.ref) },
      kind: "learned",
      title: title(mc.title, ctx.t("record.source.academy")),
      outcomes: mc.learningOutcomes.slice(0, LIMITS.outcomes).map((o) => ({
        text: clip(o, LIMITS.outcome),
        lang: c["ext:textLanguage"],
        from: { type: "academy-module" as const, ref },
      })),
      day: dayOf(mc.dateOfIssue, ctx.today),
      ...(await jsonEvidence(c)),
    });
  }
  return out;
}
