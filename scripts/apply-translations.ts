/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Writes the translations a native speaker filled into docs/translations/<locale>.json into the
 * lessons' `translations` layer. Only non-empty "translation" values are applied, and only when
 * the original text in the lesson is still the one that was translated; every changed lesson is
 * validated with the lesson schema before it is written.
 *
 *   npx tsx scripts/apply-translations.ts docs/translations/tr.json
 *   npm run validate:content && npm run content:index
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT_DIR } from "./lib/content-files";
import { parseLesson } from "../src/content/schema/lesson.schema";
import { originalOf, parseRefPath, withTranslation } from "../src/engine/translation";
import { isUiLocale } from "../src/i18n/config";

interface FillIn {
  locale: string;
  lessons: Record<string, { file: string; fields: Record<string, { original: string; translation: string }> }>;
}

const file = process.argv[2];
if (!file) {
  console.error("usage: npx tsx scripts/apply-translations.ts docs/translations/<locale>.json");
  process.exit(2);
}
const input = JSON.parse(readFileSync(file, "utf8")) as FillIn;
if (!isUiLocale(input.locale)) {
  console.error(`apply-translations: "${input.locale}" is not an interface locale`);
  process.exit(2);
}

let applied = 0;
let skipped = 0;
let failed = 0;
for (const [key, entry] of Object.entries(input.lessons)) {
  const fields = Object.entries(entry.fields).filter(([, f]) => f.translation.trim().length > 0);
  if (fields.length === 0) continue;
  const path = join(ROOT_DIR, entry.file);
  const parsed = parseLesson(JSON.parse(readFileSync(path, "utf8")));
  if (!parsed.ok) {
    console.error(`apply-translations: ${key}: the lesson is invalid, fix it first (${parsed.errors[0]})`);
    failed++;
    continue;
  }
  let lesson = parsed.lesson;
  for (const [refText, { original, translation }] of fields) {
    const ref = parseRefPath(refText);
    if (!ref) {
      console.warn(`apply-translations: ${key}: unknown field "${refText}", skipped`);
      skipped++;
      continue;
    }
    if (originalOf(lesson, ref) !== original) {
      console.warn(`apply-translations: ${key}: ${refText} changed since it was listed, skipped (translate the new text)`);
      skipped++;
      continue;
    }
    lesson = withTranslation(lesson, input.locale, ref, translation.trim());
    applied++;
  }
  const checked = parseLesson(lesson);
  if (!checked.ok) {
    console.error(`apply-translations: ${key}: ${checked.errors.join("; ")}`);
    failed++;
    continue;
  }
  // Write the file as it was plus the layer, so no default the schema adds lands in the file.
  const raw = JSON.parse(readFileSync(path, "utf8")) as Record<string, unknown>;
  writeFileSync(path, JSON.stringify({ ...raw, translations: checked.lesson.translations }, null, 2) + "\n");
}
console.log(`apply-translations: ${applied} translations applied, ${skipped} skipped, ${failed} lessons failed`);
process.exit(failed > 0 ? 1 : 0);
