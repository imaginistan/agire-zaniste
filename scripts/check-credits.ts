/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Checks CREDITS.json against the files that were not made by this project.
 * Usage:
 *   npm run check:credits            # report problems, exit 1 if any
 *   npm run check:credits -- --hash  # print the "sha256" line for every file that needs a credit
 *
 * Folders whose files must each have an entry: public/fonts, content/assets, content/audio,
 * content/third-party (spelling dictionaries). An entry is a provenance record
 * (src/content/schema/provenance.schema.ts) with the file's path, licence file and SHA-256;
 * CREDITS.json is the one place a file is credited. Recordings the
 * teachers' studio publishes (content/audio/<language>/<lessonId>/…, for a lesson that exists) are
 * the lesson's own work under its CC BY-SA licence and need no entry. Lessons, books and videos
 * carry their own records and are checked by validate-content, which also fails when a lesson
 * uses a bundled file that has no entry here. See docs/ADDING_ASSETS.md and
 * docs/ADDING_OPEN_CONTENT.md.
 */
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { checkCredits, creditsFileSchema, isOwnRecording } from "../src/lib/credits/validate";

const ROOT = join(fileURLToPath(import.meta.url), "..", "..");
const CREDITS_FILE = join(ROOT, "CREDITS.json");
const THIRD_PARTY_DIRS = ["public/fonts", "content/assets", "content/audio", "content/third-party"];

/** README files, NOTICE files and licence texts that sit beside the assets are documentation, not assets. */
const isDocumentation = (name: string) => /^readme(\.md)?$/i.test(name) || /^notice(\.txt|\.md)?$/i.test(name) || /licen[sc]e.*\.txt$/i.test(name);

function walk(dir: string, out: string[] = []): string[] {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) walk(full, out);
    else out.push(relative(ROOT, full).split(sep).join("/"));
  }
  return out;
}

const sha256Of = (path: string) => createHash("sha256").update(readFileSync(join(ROOT, path))).digest("hex");

const inThirdPartyDirs = THIRD_PARTY_DIRS.flatMap((d) => walk(join(ROOT, d)));
const lessonKeys = new Set(
  walk(join(ROOT, "content", "lessons"))
    .map((p) => /^content\/lessons\/([^/]+)\/[^/]+\/([^/]+)\.json$/.exec(p))
    .filter((m): m is RegExpExecArray => m !== null)
    .map((m) => `${m[1]}/${m[2]}`),
);
const required = inThirdPartyDirs.filter((p) => !isDocumentation(p.split("/").pop() ?? "") && !isOwnRecording(p, lessonKeys));

if (process.argv.includes("--hash")) {
  for (const path of required) console.log(`${path}  ${sha256Of(path)}`);
  process.exit(0);
}

let file: unknown;
try {
  file = JSON.parse(readFileSync(CREDITS_FILE, "utf8"));
} catch (error) {
  console.error(`check-credits: cannot read CREDITS.json: ${(error as Error).message}`);
  process.exit(2);
}

// Files outside the third-party folders can still be credited; they only need to exist.
const parsed = creditsFileSchema.safeParse(file);
const extra = parsed.success ? parsed.data.credits.flatMap((c) => [c.path, ...(c.licenceFile ? [c.licenceFile] : [])]) : [];
const existing = [...new Set([...inThirdPartyDirs, ...extra.filter((p) => existsSync(join(ROOT, p)))])];

const problems = checkCredits({ file, required, existing, sha256Of });
if (problems.length > 0) {
  console.error(`check-credits: ${problems.length} problem(s)`);
  for (const problem of problems) console.error(`  - ${problem}`);
  process.exit(1);
}
console.log(`check-credits: ${required.length} third-party file(s) credited OK`);
