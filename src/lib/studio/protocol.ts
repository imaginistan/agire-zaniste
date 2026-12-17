/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/** Shared by the studio (browser) and the server routes: the header that carries the studio code. */
export const STUDIO_CODE_HEADER = "x-studio-code";

/** What /api/studio/status answers. */
export interface StudioStatus {
  studio: "open" | "locked" | "not-configured";
  wrongCode: boolean;
  llm: boolean;
  github: boolean;
}

/** Headers for the studio's server calls: JSON, plus the device's studio code when it has one. */
export function studioHeaders(studioCode?: string): Record<string, string> {
  return { "content-type": "application/json", ...(studioCode ? { [STUDIO_CODE_HEADER]: studioCode } : {}) };
}
