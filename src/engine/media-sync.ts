/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Pure helpers for Agirê TV: a silent picture track plays together with a separate narration
 * track in the chosen language, and the two are kept in step.
 */

/**
 * The narration track to start with: the language the child learns (hearing it is the point),
 * then the interface language, then the video's first track. No language is preferred by default.
 */
export function defaultAudioLanguage(trackLanguages: string[], locale: string, learned?: string): string | null {
  if (trackLanguages.length === 0) return null;
  for (const lang of [learned, locale]) if (lang && trackLanguages.includes(lang)) return lang;
  return trackLanguages[0];
}

/** Narration drifts a little while both play; re-align only when the gap would be heard. */
export function needsResync(videoTime: number, audioTime: number, tolerance = 0.3): boolean {
  return Math.abs(videoTime - audioTime) > tolerance;
}

/** "1:05" style duration for cards. */
export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rest = String(s % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${rest}` : `${m}:${rest}`;
}
