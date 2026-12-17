/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/** Server-side access to learning tracks (content/tracks/<id>.json), read at build time. */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { trackSchema, type Track } from "@/content/schema/track.schema";

const TRACK_DIR = path.join(process.cwd(), "content", "tracks");

export function listTracks(): Track[] {
  if (!existsSync(TRACK_DIR)) return [];
  return readdirSync(TRACK_DIR)
    .filter((f) => f.endsWith(".json"))
    .sort()
    .map((f) => trackSchema.parse(JSON.parse(readFileSync(path.join(TRACK_DIR, f), "utf8"))));
}

export function getTrack(id: string): Track | null {
  if (!/^[a-z0-9][a-z0-9-]*$/.test(id)) return null;
  const file = path.join(TRACK_DIR, `${id}.json`);
  if (!existsSync(file)) return null;
  return trackSchema.parse(JSON.parse(readFileSync(file, "utf8")));
}
