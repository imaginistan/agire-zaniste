/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/** Server-side access to Agirê TV records (content/tv/<id>.json), read at build time. */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { videoSchema, type Video } from "@/content/schema/video.schema";

const TV_DIR = path.join(process.cwd(), "content", "tv");

export function listVideos(): Video[] {
  if (!existsSync(TV_DIR)) return [];
  return readdirSync(TV_DIR)
    .filter((f) => f.endsWith(".json"))
    .sort()
    .map((f) => videoSchema.parse(JSON.parse(readFileSync(path.join(TV_DIR, f), "utf8"))));
}

export function getVideo(id: string): Video | null {
  if (!/^[a-z0-9][a-z0-9-]*$/.test(id)) return null;
  const file = path.join(TV_DIR, `${id}.json`);
  if (!existsSync(file)) return null;
  return videoSchema.parse(JSON.parse(readFileSync(file, "utf8")));
}
