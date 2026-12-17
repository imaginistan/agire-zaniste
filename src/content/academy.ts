/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/** Server-side access to Academy programmes (content/academy/programmes/<id>.json), read at build time. */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { programmeSchema, type AcademyProgramme } from "@/content/schema/academy.schema";

const PROGRAMME_DIR = path.join(process.cwd(), "content", "academy", "programmes");

export function listProgrammes(): AcademyProgramme[] {
  if (!existsSync(PROGRAMME_DIR)) return [];
  return readdirSync(PROGRAMME_DIR)
    .filter((f) => f.endsWith(".json"))
    .sort()
    .map((f) => programmeSchema.parse(JSON.parse(readFileSync(path.join(PROGRAMME_DIR, f), "utf8"))));
}

export function getProgramme(id: string): AcademyProgramme | null {
  if (!/^[a-z0-9][a-z0-9-]*$/.test(id)) return null;
  const file = path.join(PROGRAMME_DIR, `${id}.json`);
  if (!existsSync(file)) return null;
  return programmeSchema.parse(JSON.parse(readFileSync(file, "utf8")));
}
