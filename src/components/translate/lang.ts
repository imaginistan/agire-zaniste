/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Language names and text attributes for the two columns. The target is always one of the
 * school's languages; the source may be any language, named and directed by the translator.
 */
import type { TranslationProject } from "@/engine/translation/project";
import { langAttrs, languageDisplay } from "@/i18n/language-display";

/** The code a source in a language the school does not have is stored with when no code was typed. */
export const UNDETERMINED = "und";

export function sourceName(project: Pick<TranslationProject, "sourceLanguage" | "sourceLabel">): string {
  return project.sourceLabel.trim() || languageDisplay(project.sourceLanguage).name;
}

export function targetName(project: Pick<TranslationProject, "targetLanguage">): string {
  return languageDisplay(project.targetLanguage).name;
}

export function sourceAttrs(project: Pick<TranslationProject, "sourceLanguage" | "sourceLabel" | "sourceDir">): { lang?: string; dir: "ltr" | "rtl" | "auto" } {
  if (!project.sourceLabel.trim()) return langAttrs(project.sourceLanguage);
  return { ...(project.sourceLanguage !== UNDETERMINED ? { lang: project.sourceLanguage } : {}), dir: project.sourceDir };
}
