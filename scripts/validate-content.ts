/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Validates every lesson, the language registry and the curricula against the
 * Zod schemas, checks that referenced media files exist and that lesson ids are
 * unique per language. Runs before every build and in CI.
 *
 * Provenance (docs/ADDING_OPEN_CONTENT.md): every lesson, book and video that declares a source
 * from elsewhere is held to the provenance rules by its schema (licence on the accepted list,
 * creators and address for CC BY / BY-SA, the EU basis for public domain, share-alike, the
 * sources' own demands). On top, a lesson may not use a bundled picture or sound
 * (/content/assets, /content/audio) that has no record: CREDITS.json is the one place a file is
 * credited, so a lesson's own `provenance.parts` may not credit such a file a second time. Studio
 * recordings (/content/audio/<language>/<lessonId>/…) are the lesson's own work.
 *
 * Lessons' translation layers are validated by the lesson schema (unknown locales, unknown card,
 * option or group ids and empty strings are errors). Coverage of the translation layer is then
 * reported, as warnings only, into docs/TRANSLATION_COVERAGE.md and docs/translations/*.json
 * (the lists native speakers fill in; see scripts/apply-translations.ts).
 *
 *   npm run validate:content
 */
import { existsSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { walkLessonFiles, CONTENT_DIR, readJson } from "./lib/content-files";
import {
  curriculumSchema,
  languageRegistrySchema,
  parseLesson,
  type Lesson,
} from "../src/content/schema/lesson.schema";
import { isLegacyFolder } from "../src/content/schema/levels";
import { lexiconSchema } from "../src/content/schema/lexicon.schema";
import { bookSchema } from "../src/content/schema/book.schema";
import { videoSchema, videoProvenance } from "../src/content/schema/video.schema";
import { trackSchema } from "../src/content/schema/track.schema";
import { programmeSchema } from "../src/content/schema/academy.schema";
import { hasLightArt } from "../src/components/art/light-art";
import { picturesIn } from "../src/components/art/light/emoji-scan";
import { TEMPLATE_IDS } from "../src/engine/blocks/game";
import { UI_LOCALES } from "../src/i18n/config";
import { ROOT_DIR } from "./lib/content-files";
import { BUNDLED_MEDIA_PREFIXES, lessonMediaUrls, uncreditedFiles } from "../src/content/attribution";
import { provenanceOf, provenanceProblems } from "../src/content/schema/provenance.schema";
import { creditAsPart, creditsFileSchema } from "../src/lib/credits/validate";

const problems: string[] = [];
const report = (file: string, message: string) => problems.push(`${relative(process.cwd(), file)}: ${message}`);
let coverage: { summary: string } | null = null;

const languages = languageRegistrySchema.safeParse(readJson(join(CONTENT_DIR, "languages.json")));
if (!languages.success) {
  report(join(CONTENT_DIR, "languages.json"), languages.error.issues.map((i) => i.message).join("; "));
  process.exit(printAndExit());
}
const languageCodes = new Set(languages.data.map((l) => l.code));

// The offline lexicon: valid schema, and only known language codes.
const lexiconFile = join(CONTENT_DIR, "lexicon.json");
const lexicon = lexiconSchema.safeParse(readJson(lexiconFile));
if (!lexicon.success) report(lexiconFile, lexicon.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
else
  for (const concept of lexicon.data.concepts)
    for (const lang of Object.keys(concept.words))
      if (!languageCodes.has(lang)) report(lexiconFile, `concept "${concept.id}" uses unknown language "${lang}"`);

// Bundled files' credits (CREDITS.json; npm run check:credits checks the file itself in full).
const creditsFile = creditsFileSchema.safeParse(readJson(join(ROOT_DIR, "CREDITS.json")));
if (!creditsFile.success) report(join(ROOT_DIR, "CREDITS.json"), "does not follow the provenance model; run npm run check:credits for details");
const fileCredits = new Map((creditsFile.success ? creditsFile.data.credits : []).map((c) => [creditAsPart(c).ref, c]));
let creditedItems = 0;

const seenIds = new Map<string, string>();
const lessonFiles = new Map<Lesson, string>();
const lessonsByLanguage = new Map<string, Lesson[]>();

for (const file of walkLessonFiles()) {
  const relPath = relative(CONTENT_DIR, file).split("\\").join("/");
  const [, language, fileName, ...deeper] = relPath.split("/");
  if (deeper.length > 0) report(file, "lessons live directly in their language's folder: content/lessons/<language>/<id>.json (a level is a field of the lesson, not a folder)");
  const parsed = parseLesson(readJson(file));
  if (!parsed.ok) {
    parsed.errors.forEach((e) => report(file, e));
    continue;
  }
  const lesson = parsed.lesson;
  if (lesson.language !== language) report(file, `lesson.language "${lesson.language}" does not match folder "${language}"`);
  if (isLegacyFolder(lesson.id)) report(file, `lesson id "${lesson.id}" is the name of an old folder; an address with it would be read as an old address`);
  if (fileName !== `${lesson.id}.json`) report(file, `file name should be "${lesson.id}.json"`);
  if (!languageCodes.has(lesson.language)) report(file, `unknown language "${lesson.language}" (add it to content/languages.json)`);

  const key = `${lesson.language}/${lesson.id}`;
  if (seenIds.has(key)) report(file, `duplicate lesson id "${lesson.id}" (also in ${seenIds.get(key)})`);
  seenIds.set(key, relPath);

  for (const url of collectMediaUrls(lesson)) {
    if (/^https?:\/\//.test(url)) continue;
    const local = url.startsWith("/content/") ? join(CONTENT_DIR, url.slice("/content/".length)) : null;
    if (!local) report(file, `media URL "${url}" must start with /content/ or be absolute`);
    else if (!existsSync(local)) report(file, `missing media file for "${url}"`);
  }

  for (const card of lesson.items) {
    if (card.prompt.audioData) report(file, `card "${card.id}" still contains audioData; published lessons must use audioUrl`);
  }

  // Credits: every bundled file the lesson uses has a record, and that record lives in CREDITS.json only.
  const used = lessonMediaUrls(lesson);
  const ownRecordings = `/content/audio/${lesson.language}/${lesson.id}/`;
  for (const url of uncreditedFiles(used, undefined, fileCredits, (u) => u.startsWith(ownRecordings)))
    report(file, `uses ${url}, a file from elsewhere with no record: add it to CREDITS.json (docs/ADDING_OPEN_CONTENT.md)`);
  for (const part of lesson.provenance?.parts ?? [])
    if (BUNDLED_MEDIA_PREFIXES.some((p) => part.ref.startsWith(p))) report(file, `provenance.parts credits the file ${part.ref}; files are credited in CREDITS.json only`);
  if (provenanceOf(lesson) || used.some((u) => fileCredits.has(u))) creditedItems++;

  lessonsByLanguage.set(lesson.language, [...(lessonsByLanguage.get(lesson.language) ?? []), lesson]);
  lessonFiles.set(lesson, relative(ROOT_DIR, file).split("\\").join("/"));
}

for (const language of languages.data) {
  const curriculumFile = join(CONTENT_DIR, "curriculum", `${language.code}.json`);
  if (!existsSync(curriculumFile)) {
    report(curriculumFile, "missing curriculum file");
    continue;
  }
  const curriculum = curriculumSchema.safeParse(readJson(curriculumFile));
  if (!curriculum.success) {
    curriculum.error.issues.forEach((i) => report(curriculumFile, `${i.path.join(".")}: ${i.message}`));
    continue;
  }
  const ids = new Set((lessonsByLanguage.get(language.code) ?? []).map((l) => l.id));
  const levelOfId = new Map((lessonsByLanguage.get(language.code) ?? []).map((l) => [l.id, l.level]));
  for (const [level, group] of Object.entries(curriculum.data.levels)) {
    for (const id of group.lessonIds) {
      if (!ids.has(id)) report(curriculumFile, `level ${level} references unknown lesson "${id}"`);
      else if (String(levelOfId.get(id)) !== level) report(curriculumFile, `level ${level} lists "${id}", a lesson of level ${levelOfId.get(id)}`);
    }
  }
}

// The living library: valid books, known languages, file name = id, folder = language.
let bookCount = 0;
const libraryDir = join(CONTENT_DIR, "library");
if (existsSync(libraryDir)) {
  for (const lang of readdirSync(libraryDir)) {
    if (!languageCodes.has(lang)) report(join(libraryDir, lang), `unknown language folder "${lang}"`);
    for (const name of readdirSync(join(libraryDir, lang)).filter((f) => f.endsWith(".json"))) {
      const file = join(libraryDir, lang, name);
      const parsed = bookSchema.safeParse(readJson(file));
      if (!parsed.success) {
        report(file, parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
        continue;
      }
      if (parsed.data.id !== name.replace(/\.json$/, "")) report(file, `id "${parsed.data.id}" must match the file name`);
      if (parsed.data.language !== lang) report(file, `language "${parsed.data.language}" must match the folder "${lang}"`);
      if (provenanceOf(parsed.data)) creditedItems++;
      bookCount++;
    }
  }
}

// Agirê TV: valid records, known languages, local media files that exist.
let videoCount = 0;
const tvDir = join(CONTENT_DIR, "tv");
const textLanguages = new Set<string>([...languageCodes, ...UI_LOCALES]);
if (existsSync(tvDir)) {
  for (const name of readdirSync(tvDir).filter((f) => f.endsWith(".json"))) {
    const file = join(tvDir, name);
    const parsed = videoSchema.safeParse(readJson(file));
    if (!parsed.success) {
      report(file, parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
      continue;
    }
    const v = parsed.data;
    if (v.id !== name.replace(/\.json$/, "")) report(file, `id "${v.id}" must match the file name`);
    const langs = [...Object.keys(v.title), ...Object.keys(v.description), ...v.audioTracks.map((t) => t.language), ...v.subtitles.map((s) => s.language)];
    for (const lang of langs) if (!textLanguages.has(lang)) report(file, `unknown language "${lang}"`);
    const urls = [...v.video, ...v.audioTracks.flatMap((t) => t.sources)].map((s) => s.url).concat(v.subtitles.map((s) => s.url));
    for (const url of urls) if (url.startsWith("/content/") && !existsSync(join(CONTENT_DIR, url.slice("/content/".length)))) report(file, `missing media file ${url}`);
    // A video from PeerTube or the Internet Archive is credited from its source fields: they must meet the same rules.
    const credit = videoProvenance(v);
    for (const record of credit ? [...(credit.work ? [credit.work] : []), ...(credit.parts ?? [])] : [])
      for (const p of provenanceProblems(record, { year: new Date().getUTCFullYear() })) report(file, `credits: ${p.message}`);
    if (credit) creditedItems++;
    videoCount++;
  }
}

// Learning tracks: valid records; every unit lesson exists in its language and at the level's number.
let trackCount = 0;
const tracksDir = join(CONTENT_DIR, "tracks");
if (existsSync(tracksDir)) {
  const templateIds = new Set<string>(TEMPLATE_IDS);
  for (const name of readdirSync(tracksDir).filter((f) => f.endsWith(".json"))) {
    const file = join(tracksDir, name);
    const parsed = trackSchema.safeParse(readJson(file));
    if (!parsed.success) {
      report(file, parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
      continue;
    }
    const track = parsed.data;
    if (track.id !== name.replace(/\.json$/, "")) report(file, `id "${track.id}" must match the file name`);
    for (const level of track.levels)
      for (const unit of level.units) {
        for (const [lang, ids] of Object.entries(unit.lessons)) {
          if (!languageCodes.has(lang)) report(file, `${unit.id}: unknown language "${lang}"`);
          const known = lessonsByLanguage.get(lang) ?? [];
          for (const id of ids)
            if (!known.some((l) => l.id === id && l.level === level.level)) report(file, `${unit.id}: no ${lang} lesson "${id}" at level ${level.level}`);
        }
        const template = unit.activity?.template;
        if (template && !templateIds.has(template)) report(file, `${unit.id}: unknown game template "${template}"`);
      }
    trackCount++;
  }
}

// Academy programmes: valid records, id matching the file name, and none of the titles the Academy
// must not use for what it awards (they are legally protected in many countries).
let programmeCount = 0;
const academyDir = join(CONTENT_DIR, "academy", "programmes");
if (existsSync(academyDir)) {
  for (const name of readdirSync(academyDir).filter((f) => f.endsWith(".json"))) {
    const file = join(academyDir, name);
    const raw = readJson(file);
    const parsed = programmeSchema.safeParse(raw);
    if (!parsed.success) {
      report(file, parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
      continue;
    }
    if (parsed.data.id !== name.replace(/\.json$/, "")) report(file, `id "${parsed.data.id}" must match the file name`);
    if (/universit|degree|diploma|üniversite/i.test(JSON.stringify(raw))) report(file, "the Academy awards micro-credentials: never call them a university, a degree or a diploma");
    programmeCount++;
  }
}

// Picture coverage: every emoji that content uses as a picture must have light art. Emoji that
// teachers type at run time just show the neutral medallion; shipped content may not.
const jsonFiles = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === "schema" ? [] : jsonFiles(path);
    return name.endsWith(".json") && !["index.json", "zenodo-records.json"].includes(name) ? [path] : [];
  });
const missingPictures = new Map<string, Set<string>>();
for (const file of jsonFiles(CONTENT_DIR))
  for (const { emoji } of picturesIn(readJson(file)))
    if (!hasLightArt(emoji)) (missingPictures.get(emoji) ?? missingPictures.set(emoji, new Set()).get(emoji)!).add(relative(process.cwd(), file));
for (const [emoji, files] of missingPictures) {
  const code = [...emoji].map((c) => `U+${c.codePointAt(0)!.toString(16).toUpperCase()}`).join(" ");
  report(CONTENT_DIR, `picture ${emoji} (${code}) has no light art (draw it in src/components/art/light/); used in ${[...files].slice(0, 3).join(", ")}${files.size > 3 ? ` and ${files.size - 3} more` : ""}`);
}

// Translation coverage: warnings, written to docs/ so native speakers see what is missing.
// The report module loads the lexicon at import, so it is imported only once the lexicon is valid.
const finish = () => process.exit(printAndExit());
if (lexicon.success) {
  const all = [...lessonsByLanguage.values()].flat().sort((a, b) => `${a.language}/${a.id}`.localeCompare(`${b.language}/${b.id}`));
  import("./lib/translation-report")
    .then((m) => {
      coverage = m.writeTranslationReport(all, (lesson) => lessonFiles.get(lesson) ?? "", join(ROOT_DIR, "docs"));
    })
    .catch((error: unknown) => report(join(ROOT_DIR, "docs", "TRANSLATION_COVERAGE.md"), `could not write the coverage report: ${String(error)}`))
    .finally(finish);
} else finish();

/** Every media address a lesson uses, memory pairs included (src/content/attribution.ts). */
function collectMediaUrls(lesson: Lesson): string[] {
  return lessonMediaUrls(lesson);
}

function printAndExit(): number {
  if (coverage) console.warn(`validate-content: translation coverage (warnings): ${coverage.summary}; see docs/TRANSLATION_COVERAGE.md`);
  if (problems.length === 0) {
    console.log(`validate-content: ${seenIds.size} lessons in ${lessonsByLanguage.size} languages, ${bookCount} books, ${videoCount} videos, ${trackCount} tracks and ${programmeCount} Academy programmes OK; ${creditedItems} carry credits from elsewhere`);
    return 0;
  }
  console.error(`validate-content: ${problems.length} problem(s)`);
  for (const p of problems) console.error(`  - ${p}`);
  return 1;
}
