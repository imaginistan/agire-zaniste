/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Verifies that every source file starts with the founder attribution header.
 * Usage:
 *   node scripts/check-headers.mjs        # report missing/altered headers, exit 1 if any
 *   node scripts/check-headers.mjs --fix  # prepend the header where it is missing
 *
 * The header text is read from this file's own first comment block so that
 * `rename-project` only has to rewrite the placeholders once.
 */
import { readFileSync, writeFileSync, readdirSync, statSync } from "node:fs";
import { join, extname } from "node:path";
import { fileURLToPath } from "node:url";

const SELF = fileURLToPath(import.meta.url);
const ROOT = join(SELF, "..", "..");
const DIRS = ["src", "app", "config", "scripts", "proxy.ts"];
const EXTENSIONS = new Set([".ts", ".tsx", ".mjs"]);
const fix = process.argv.includes("--fix");

const selfSource = readFileSync(SELF, "utf8");
const headerMatch = selfSource.match(/^\/\*\*[\s\S]*?\*\/\n/);
if (!headerMatch) {
  console.error("check-headers: could not read the header template from its own source");
  process.exit(2);
}
export const HEADER = headerMatch[0];

function walk(dir, out = []) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) {
      if (entry === "node_modules" || entry.startsWith(".")) continue;
      walk(full, out);
    } else if (EXTENSIONS.has(extname(entry)) && !entry.endsWith(".d.ts")) {
      out.push(full);
    }
  }
  return out;
}

const files = DIRS.flatMap((d) => {
  const full = join(ROOT, d);
  try {
    return statSync(full).isDirectory() ? walk(full) : [full];
  } catch {
    return [];
  }
});

const missing = [];
for (const file of files) {
  const source = readFileSync(file, "utf8").replace(/^﻿/, "");
  if (source.startsWith(HEADER)) continue;
  if (fix) {
    writeFileSync(file, HEADER + "\n" + source.replace(/^\s*\/\*\*[\s\S]*?SPDX-License-Identifier[^\n]*\n\s*\*\/\n?/, ""));
    console.log(`fixed   ${file.slice(ROOT.length + 1)}`);
  } else {
    missing.push(file.slice(ROOT.length + 1));
  }
}

if (missing.length > 0) {
  console.error(`check-headers: ${missing.length} file(s) without the attribution header:`);
  for (const f of missing) console.error(`  - ${f}`);
  console.error("Run `node scripts/check-headers.mjs --fix` to add it.");
  process.exit(1);
}
console.log(`check-headers: ${files.length} files OK`);
