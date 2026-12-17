/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Archives reviewed lessons on Zenodo and records their DOIs.
 *
 *   ZENODO_TOKEN=… [ZENODO_URL=https://sandbox.zenodo.org] [ZENODO_CORE_DOI=10.5281/zenodo.N] \
 *     npx tsx scripts/zenodo-deposit.ts content/lessons/ku-kurmanji/reng.json …
 *   npx tsx scripts/zenodo-deposit.ts --all --dry-run     # print metadata, touch nothing
 *
 * Lessons still marked needsReview are skipped: only steward-reviewed lessons get a DOI.
 * The sandbox is the default on purpose; set ZENODO_URL=https://zenodo.org only when the
 * founders decide to go public (DOIs on zenodo.org are permanent).
 */
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { languageRegistrySchema, parseLesson, type Lesson } from "../src/content/schema/lesson.schema";
import {
  buildZenodoMetadata,
  depositLesson,
  needsDeposit,
  recordKey,
  type ZenodoRecords,
} from "../src/lib/zenodo/deposit";

const ROOT = process.cwd();
const RECORDS = join(ROOT, "content", "zenodo-records.json");
const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const full = join(dir, entry);
    return statSync(full).isDirectory() ? walk(full) : full.endsWith(".json") ? [full] : [];
  });
}

const files = args.includes("--all")
  ? walk(join(ROOT, "content", "lessons"))
  : args.filter((a) => !a.startsWith("--")).map((a) => join(ROOT, a));
const languages = languageRegistrySchema.parse(
  JSON.parse(readFileSync(join(ROOT, "content", "languages.json"), "utf8")),
);
const records: ZenodoRecords = existsSync(RECORDS) ? JSON.parse(readFileSync(RECORDS, "utf8")) : {};

function audioFiles(lesson: Lesson): [string, Uint8Array][] {
  const urls = new Set<string>();
  for (const card of lesson.items) {
    for (const m of [card.prompt, card.match, ...(card.options ?? []), ...(card.storyPages ?? [])]) {
      if (m?.audioUrl?.startsWith("/content/")) urls.add(m.audioUrl);
    }
  }
  return [...urls].flatMap((url) => {
    const path = join(ROOT, url.slice(1));
    return existsSync(path)
      ? [[url.split("/").pop()!, new Uint8Array(readFileSync(path))] as [string, Uint8Array]]
      : [];
  });
}

const token = process.env.ZENODO_TOKEN;
if (!dryRun && !token) {
  console.error("zenodo-deposit: ZENODO_TOKEN is not set (use --dry-run to preview).");
  process.exit(1);
}

async function main() {
  let changed = 0;
  for (const file of files) {
    if (!existsSync(file)) continue; // deleted in this push
    const parsed = parseLesson(JSON.parse(readFileSync(file, "utf8")));
    if (!parsed.ok) {
      console.error(`skip ${relative(ROOT, file)}: invalid lesson`);
      continue;
    }
    const lesson = parsed.lesson;
    if (!needsDeposit(lesson, records)) {
      console.log(
        `skip ${recordKey(lesson)}: ${lesson.needsReview ? "not reviewed yet" : "already archived at this version"}`,
      );
      continue;
    }
    const language = languages.find((l) => l.code === lesson.language);
    if (dryRun) {
      console.log(
        JSON.stringify(
          {
            key: recordKey(lesson),
            metadata: buildZenodoMetadata(lesson, language, { coreDoi: process.env.ZENODO_CORE_DOI }),
          },
          null,
          2,
        ),
      );
      continue;
    }
    const record = await depositLesson(lesson, language, records[recordKey(lesson)], {
      baseUrl: process.env.ZENODO_URL ?? "https://sandbox.zenodo.org",
      token: token!,
      coreDoi: process.env.ZENODO_CORE_DOI || undefined,
      extraFiles: audioFiles(lesson),
    });
    records[recordKey(lesson)] = record;
    changed++;
    console.log(`archived ${recordKey(lesson)} → ${record.doi}`);
  }

  if (changed > 0) writeFileSync(RECORDS, JSON.stringify(records, null, 2) + "\n");
  console.log(`zenodo-deposit: ${changed} lesson(s) archived.`);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
