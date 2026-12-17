/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/** Shared helpers for the content scripts (validate, index, schema export). */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

export const ROOT_DIR = join(__dirname, "..", "..");
export const CONTENT_DIR = join(ROOT_DIR, "content");
export const LESSONS_DIR = join(CONTENT_DIR, "lessons");

export function readJson(file: string): unknown {
  return JSON.parse(readFileSync(file, "utf8"));
}

/** All lesson JSON files, sorted for deterministic output. */
export function walkLessonFiles(): string[] {
  const out: string[] = [];
  const walk = (dir: string) => {
    let entries: string[] = [];
    try {
      entries = readdirSync(dir);
    } catch {
      return;
    }
    for (const entry of entries.sort()) {
      const full = join(dir, entry);
      if (statSync(full).isDirectory()) walk(full);
      else if (entry.endsWith(".json")) out.push(full);
    }
  };
  walk(LESSONS_DIR);
  return out;
}
