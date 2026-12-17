/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * "Send to the school": the files and the human-readable summary of one pull request made from a
 * teacher's contributions. Isomorphic and pure (the shipped lessons and curricula are passed in),
 * so the server route and the browser's file download produce the same thing:
 *
 *  - content files changed: every lesson the contributions change (recordings moved to
 *    content/audio by packageLesson) and every curriculum whose order changed;
 *  - a record of each contribution under contributions/ (JSON, recordings replaced by the file
 *    they became), so reviewers see exactly what the teacher kept;
 *  - each wish as a Markdown file under contributions/wishes/, in the teacher's words;
 *  - each new library book (a translation from the translator's workbench) as a book file under
 *    content/library/<language>/, never over a book the library already has.
 *
 * Lexicon proposals and games are records only: the shared lexicon changes by review, not by a
 * teacher's device, and games have no folder in the content yet.
 */
import { project } from "@config/project";
import { curriculumSchema, type Curriculum, type Lesson } from "@/content/schema/lesson.schema";
import { levelFromKey, levelKey } from "@/content/schema/levels";
import { listLessons } from "@/content/registry";
import { applyAll, curriculumKey, emptyState, lessonKey, targetOf, type SchoolState } from "@/engine/contrib/apply";
import { describe } from "@/engine/contrib/describe";
import type { Contribution } from "@/engine/contrib/schema";
import { toBase64, utf8 } from "@/credentials/encoding";
import { assertPathComponent, markdownText, oneLine, packageLesson } from "@/lib/github/package-lesson";

export interface PullRequestInput {
  contributions: readonly Contribution[];
  /** The shipped lesson, or null when it does not exist. */
  loadLesson: (language: string, id: string) => Lesson | null;
  loadCurriculum: (language: string) => Curriculum | null;
  /** The library book ids that ship today in a language (a new book never replaces one). */
  shippedBooks?: (language: string) => string[];
}

export interface ContributionPullRequest {
  /** Repository path → base64 content. */
  files: Record<string, string>;
  title: string;
  body: string;
  /** Contributions that could not be applied to the shipped content (the request is refused if any). */
  problems: string[];
}

const text = (s: string) => toBase64(utf8(s));
const bookPath = (language: string, id: string) => `content/library/${assertPathComponent(language, "language")}/${assertPathComponent(id, "name")}.json`;

/** The record of a contribution as it goes into the repository: recordings are files, not data URIs. */
function recordOf(c: Contribution): unknown {
  if (c.kind === "recording") return { ...c, takes: c.takes.map((t) => ({ slot: t.slot, recording: "moved to content/audio" })) };
  if (c.kind === "lesson-new") return { ...c, lesson: { id: c.lesson.id, language: c.lesson.language, level: c.lesson.level, path: `content/lessons/${c.lesson.language}/${c.lesson.id}.json` } };
  if (c.kind === "book-new") return { ...c, book: { id: c.book.id, language: c.book.language, title: c.book.title, contributor: c.book.contributor } };
  return c;
}

function wishMarkdown(c: Extract<Contribution, { kind: "wish" }>): string {
  const w = c.wish;
  return [
    `# Wish ${c.id}`,
    "",
    `- **For:** ${w.forWhom}`,
    `- **Area:** ${w.area}`,
    `- **Written in:** \`${w.locale}\``,
    `- **By:** ${markdownText(oneLine(c.author.penName))}`,
    "",
    "## What",
    markdownText(w.what),
    "",
    "## Why",
    w.why.trim() ? markdownText(w.why) : "_(not given)_",
    "",
    "## How the teacher would know it works",
    markdownText(w.howToKnow),
    "",
    `_Written down by the ${project.name} workshop. The app's code is never changed by a chat; this is a request for the people who build it._`,
    "",
  ].join("\n");
}

export function contributionPullRequest(input: PullRequestInput): ContributionPullRequest {
  const { contributions } = input;
  const files: Record<string, string> = {};
  const problems: string[] = [];

  // The shipped content the contributions touch.
  const lessons: Record<string, Lesson> = {};
  const known: Record<string, string[]> = {};
  const curricula: Record<string, string[]> = {};
  const loadedCurricula = new Map<string, Curriculum | null>();
  const curriculumOf = (language: string) => {
    if (!loadedCurricula.has(language)) loadedCurricula.set(language, input.loadCurriculum(language));
    return loadedCurricula.get(language) ?? null;
  };
  for (const c of contributions) {
    const t = targetOf(c);
    if (t && c.kind !== "lesson-new") {
      const shipped = input.loadLesson(t.language, t.lessonId);
      if (shipped) lessons[lessonKey(t.language, t.lessonId)] = shipped;
    }
    const level = c.kind === "curriculum" ? { language: c.language, level: c.level } : c.kind === "lesson-new" ? { language: c.lesson.language, level: c.lesson.level } : null;
    if (level) {
      const key = curriculumKey(level.language, level.level);
      known[key] ??= listLessons(level.language, level.level).map((e) => e.id);
      const order = curriculumOf(level.language)?.levels[levelKey(level.level) as "1" | "2" | "3"]?.lessonIds;
      if (order) curricula[key] = order;
    }
  }
  const knownBooks: Record<string, string[]> = {};
  for (const c of contributions) if (c.kind === "book-new") knownBooks[c.book.language] ??= input.shippedBooks?.(c.book.language) ?? [];
  const base: SchoolState = { ...emptyState(), lessons, known, curricula, knownBooks };
  const result = applyAll(base, contributions);
  for (const f of result.failed) problems.push(`${f.id}: ${f.errors.join("; ")}`);

  // Content files: each changed lesson once, in its final state.
  const reviewed = new Set<string>();
  for (const c of contributions) {
    const t = targetOf(c);
    if (!t || !result.applied.includes(c.id)) continue;
    const key = lessonKey(t.language, t.lessonId);
    if (reviewed.has(key)) continue;
    reviewed.add(key);
    const lesson = result.state.lessons[key];
    if (!lesson) continue;
    const isNew = !lessons[key];
    const modelMade = contributions.some((x) => x.needsReview && targetOf(x) && lessonKey(targetOf(x)!.language, targetOf(x)!.lessonId) === key);
    const final: Lesson = { ...lesson, version: isNew ? lesson.version : lesson.version + 1, needsReview: lesson.needsReview || modelMade };
    try {
      Object.assign(files, packageLesson(final).files);
    } catch (error) {
      problems.push(`${key}: ${error instanceof Error ? error.message : "cannot be packaged"}`);
    }
  }
  for (const [key, order] of Object.entries(result.state.curricula)) {
    if (order === curricula[key] || !contributions.some((c) => c.kind === "curriculum" && curriculumKey(c.language, c.level) === key)) continue;
    const [language, stepKey] = [key.slice(0, key.lastIndexOf("/")), key.slice(key.lastIndexOf("/") + 1)];
    const curriculum = curriculumOf(language);
    const step = levelFromKey(stepKey) ? (stepKey as "1" | "2" | "3") : undefined;
    const level = step ? curriculum?.levels[step] : undefined;
    if (!curriculum || !level) {
      problems.push(`${key}: this level has no module in content/curriculum yet`);
      continue;
    }
    const next = curriculumSchema.parse({ ...curriculum, levels: { ...curriculum.levels, [step!]: { ...level, lessonIds: order } } });
    files[`content/curriculum/${assertPathComponent(language, "language")}.json`] = text(JSON.stringify(next, null, 2) + "\n");
  }

  // New library books, each as its own file.
  for (const c of contributions) {
    if (c.kind !== "book-new" || !result.applied.includes(c.id)) continue;
    try {
      files[bookPath(c.book.language, c.book.id)] = text(JSON.stringify({ ...c.book, needsReview: c.book.needsReview || c.needsReview }, null, 2) + "\n");
    } catch (error) {
      problems.push(`${c.book.language}/${c.book.id}: ${error instanceof Error ? error.message : "cannot be packaged"}`);
    }
  }

  // Records and wishes.
  for (const c of contributions) {
    const day = c.createdAt.slice(0, 10);
    files[`contributions/${day}-${c.id}.json`] = text(JSON.stringify(recordOf(c), null, 2) + "\n");
    if (c.kind === "wish") files[`contributions/wishes/${c.id}.md`] = text(wishMarkdown(c));
  }

  const authors = [...new Set(contributions.map((c) => oneLine(c.author.penName)))];
  const count = (kind: Contribution["kind"]) => contributions.filter((c) => c.kind === kind).length;
  const title = oneLine(`contributions: ${contributions.length} from the workshop by ${authors.join(", ")}`).slice(0, 200);
  const body = [
    `## Contributions from the ${project.name} workshop`,
    "",
    `Made by talking to the workshop and kept on a teacher's device. ${contributions.length} in this request, in the order they were kept:`,
    "",
    ...contributions.map((c, i) => {
      const t = targetOf(c);
      const lesson = t ? lessons[lessonKey(t.language, t.lessonId)] : undefined;
      const d = describe(c, "en", lesson);
      return `${i + 1}. **${c.kind}** — ${markdownText(d.headline)}${c.needsReview ? " _(proposed with an assistant: please check)_" : ""} — by ${markdownText(oneLine(c.author.penName))}`;
    }),
    "",
    `- **Lessons changed or added:** ${reviewed.size}`,
    `- **Library books added (content/library/):** ${count("book-new")}`,
    `- **Lesson orders changed:** ${count("curriculum")}`,
    `- **Lexicon proposals (records only, the shared lexicon is unchanged):** ${count("lexicon")}`,
    `- **Games (records only):** ${count("game")}`,
    `- **Wishes (contributions/wishes/):** ${count("wish")}`,
    "",
    "Each contribution's record is under `contributions/`. Teachers appear only by their pen name or the teacher collective and the anonymous teacher id.",
    "",
    "### Review checklist",
    "- [ ] A native speaker (language steward) checked every changed word",
    "- [ ] `npm run validate:content` passes",
    "- [ ] Wishes were read and, where they fit, turned into issues",
    "",
    `_Opened automatically by the ${project.name} teacher workshop._`,
  ].join("\n");
  return { files, title, body, problems };
}
