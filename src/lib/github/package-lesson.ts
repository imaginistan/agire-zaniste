/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Prepares a draft lesson for publication: inline recordings become files under
 * content/audio/<language>/<lessonId>/ and the lesson JSON references them.
 * Isomorphic — used by the server PR route and by the browser zip fallback.
 */
import { project } from "@config/project";
import type { Lesson } from "@/content/schema/lesson.schema";
import { lessonSchema } from "@/content/schema/lesson.schema";
import { toBase64, utf8 } from "@/credentials/encoding";

export interface LessonPackage {
  /** Lesson with audioData already replaced by audioUrl. */
  lesson: Lesson;
  /** Repository-relative path → base64 content. */
  files: Record<string, string>;
}

/** Recorded audio types a lesson may carry, with the file extension each is published under. */
const AUDIO_EXTENSIONS: Record<string, string> = {
  "audio/webm": "webm",
  "audio/ogg": "ogg",
  "audio/mp4": "m4a",
  "audio/mpeg": "mp3",
  "audio/wav": "wav",
  "audio/x-wav": "wav",
};
/** At most this many recordings in one lesson (60 cards with prompt, options and pages). */
export const MAX_AUDIO_FILES = 240;

/** Path components that end up in repository paths and branch names. */
const PATH_COMPONENT = /^[a-z0-9][a-z0-9-]{0,63}$/;
const LANGUAGE_COMPONENT = /^[a-z][a-z0-9-]{1,31}$/;

export class LessonPackageError extends Error {}

export function assertPathComponent(value: string, kind: "language" | "name"): string {
  const pattern = kind === "language" ? LANGUAGE_COMPONENT : PATH_COMPONENT;
  if (!pattern.test(value)) throw new LessonPackageError(`unsafe ${kind} in a file path`);
  return value;
}

function startsWith(bytes: Uint8Array, signature: number[], offset = 0): boolean {
  return signature.every((b, i) => bytes[offset + i] === b);
}

/** Checks the first bytes of a recording against its declared type (magic numbers). */
export function audioMatchesType(mime: string, bytes: Uint8Array): boolean {
  switch (AUDIO_EXTENSIONS[mime]) {
    case "webm":
      return startsWith(bytes, [0x1a, 0x45, 0xdf, 0xa3]);
    case "ogg":
      return startsWith(bytes, [0x4f, 0x67, 0x67, 0x53]);
    case "m4a":
      return startsWith(bytes, [0x66, 0x74, 0x79, 0x70], 4);
    case "mp3":
      return startsWith(bytes, [0x49, 0x44, 0x33]) || (bytes[0] === 0xff && ((bytes[1] ?? 0) & 0xe0) === 0xe0);
    case "wav":
      return startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) && startsWith(bytes, [0x57, 0x41, 0x56, 0x45], 8);
    default:
      return false;
  }
}

/** Validates an inline recording and returns its extension and base64 body; throws when unsafe. */
export function audioFromDataUri(dataUri: string): { extension: string; base64: string } {
  const comma = dataUri.indexOf(",");
  const meta = comma > 0 ? dataUri.slice(0, comma) : "";
  const base64 = comma > 0 ? dataUri.slice(comma + 1) : "";
  const mime = meta.slice("data:".length).split(";")[0].toLowerCase();
  const extension = AUDIO_EXTENSIONS[mime];
  if (!meta.startsWith("data:") || !meta.endsWith(";base64") || !extension) throw new LessonPackageError("unsupported audio type");
  if (base64.length < 16 || base64.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(base64)) throw new LessonPackageError("audio is not valid base64");
  const head = Uint8Array.from(atob(base64.slice(0, 24)), (c) => c.charCodeAt(0));
  if (!audioMatchesType(mime, head)) throw new LessonPackageError("audio content does not match its type");
  return { extension, base64 };
}

/**
 * Moves every inline recording out of the lesson into a file under
 * content/audio/<language>/<lessonId>/ and rewrites audioUrl. Runs on the
 * server before a PR and in the browser for the zip fallback.
 */
export function packageLesson(input: Lesson): LessonPackage {
  const draft = withAttribution(input);
  const files: Record<string, string> = {};
  const language = assertPathComponent(draft.language, "language");
  const lessonId = assertPathComponent(draft.id, "name");
  const audioDir = `content/audio/${language}/${lessonId}`;
  let audioCount = 0;
  const move = <T extends { audioData?: string | null; audioUrl?: string | null }>(media: T, name: string): T => {
    if (!media.audioData) return { ...media, audioData: undefined };
    if (++audioCount > MAX_AUDIO_FILES) throw new LessonPackageError("too many recordings in one lesson");
    const { extension, base64 } = audioFromDataUri(media.audioData);
    const fileName = `${assertPathComponent(name, "name")}.${extension}`;
    files[`${audioDir}/${fileName}`] = base64;
    return { ...media, audioData: undefined, audioUrl: `/content/audio/${language}/${lessonId}/${fileName}` };
  };
  const lesson: Lesson = {
    ...draft,
    items: draft.items.map((card) => ({
      ...card,
      prompt: move(card.prompt, card.id),
      options: card.options?.map((o) => move(o, `${card.id}-${o.id}`)),
      storyPages: card.storyPages?.map((p, i) => move(p, `${card.id}-page-${i + 1}`)),
    })),
  };
  const clean = lessonSchema.parse(JSON.parse(JSON.stringify(lesson)));
  files[`content/lessons/${assertPathComponent(clean.language, "language")}/${assertPathComponent(clean.id, "name")}.json`] = toBase64(utf8(JSON.stringify(clean, null, 2) + "\n"));
  return { lesson: clean, files };
}

const ATTRIBUTION_LABEL: Record<Lesson["contributor"]["attribution"], string> = {
  name: "real name",
  pseudonym: "pseudonym (do not try to identify the author)",
  collective: `the ${project.teacherCollective} (anonymous)`,
};

/** Control characters (line breaks above all) removed, so a name cannot add commit trailers. */
export function oneLine(text: string): string {
  return text.replace(/[\u0000-\u001f\u007f]+/g, " ").trim();
}

/**
 * Teacher-supplied text in a pull request: one line, Markdown characters escaped and "@" broken
 * with a zero-width space, so it cannot add links, images, headings or mention people.
 */
export function markdownText(text: string): string {
  return text
    .replace(/[\r\n\t]+/g, " ")
    .replace(/[\\`*_{}[\]()#+!<>|~]/g, (c) => `\\${c}`)
    .replace(/@/g, "@\u200b");
}

export function pullRequestBody(lesson: Lesson, audioCount: number): string {
  return [
    `## New lesson: ${markdownText(lesson.title)}`,
    "",
    `- **Contributor:** ${markdownText(lesson.contributor.name)}${lesson.contributor.githubHandle ? ` (GitHub: ${markdownText(lesson.contributor.githubHandle)})` : ""}`,
    `- **Appears in permanent records as:** ${ATTRIBUTION_LABEL[lesson.contributor.attribution]}${lesson.contributor.orcid ? ` · ORCID ${lesson.contributor.orcid}` : ""}${lesson.contributor.teacherId ? ` · teacher id \`${lesson.contributor.teacherId}\`` : ""}`,
    "- **Permanence:** the contributor confirmed that the archived record (DOI) cannot be deleted later",
    "- **Contribution statement:** DCO 1.1 and the community relicensing permission (CONTRIBUTING.md), confirmed in the studio",
    `- **Sign-off:** \`${signOffLine(lesson).replace(/`/g, "'")}\``,
    `- **Language:** \`${lesson.language}\``,
    `- **Level:** ${lesson.level}`,
    `- **Type:** ${lesson.type}`,
    `- **Cards:** ${lesson.items.length}`,
    `- **Audio recordings:** ${audioCount}`,
    `- **Licence:** ${lesson.license} (content) — confirmed by the contributor in the studio`,
    "",
    "### Review checklist",
    "- [ ] A native speaker (language steward) checked spelling and meaning",
    "- [ ] Age appropriateness confirmed",
    "- [ ] `npm run validate:content` passes",
    "- [ ] Added to `content/curriculum/<language>.json` if it belongs to a module",
    "",
    `_Opened automatically by the ${project.name} teacher studio._`,
  ].join("\n");
}

/**
 * Applies the teacher's attribution choice before anything is written to a permanent record:
 * the collective replaces the name entirely, and an ORCID is only kept with a real name.
 */
export function withAttribution(lesson: Lesson): Lesson {
  const c = lesson.contributor;
  if (c.attribution === "collective") {
    // The collective is fully anonymous: no teacher id either, so lessons cannot be linked to one person.
    return { ...lesson, contributor: { name: project.teacherCollective, attribution: "collective", role: c.role } };
  }
  if (c.attribution === "pseudonym") {
    return { ...lesson, contributor: { name: c.name, attribution: "pseudonym", teacherId: c.teacherId, role: c.role } };
  }
  return lesson;
}

/**
 * DCO sign-off for a studio contribution. Uses the name the teacher chose (pen names and the
 * collective included) and the anonymous teacher id instead of an e-mail address; ".invalid"
 * is a reserved domain, so no real address is ever implied (CONTRIBUTING.md).
 */
export function signOffLine(lesson: Lesson): string {
  const c = lesson.contributor;
  const handle = c.attribution === "collective" ? "teacher-collective" : (c.teacherId ?? "teacher");
  return `Signed-off-by: ${oneLine(c.name)} <${handle}@${project.slug}.invalid>`;
}
