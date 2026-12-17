/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Pure rules behind the shell menu and the lesson list's level saving (docs/DECISIONS.md #74).
 * Nothing here touches the screen or the device; the components only render what these decide.
 */

/** The part of a content language these rules need: its code and whether it can be shown in a second script. */
export interface ScriptCapable {
  code: string;
  altScript?: unknown;
}

/**
 * The language whose script choice the menu offers: the learned language when it has two scripts,
 * otherwise the interface language when that has two, otherwise none (the menu then shows no script
 * control at all). The choice itself is stored per language code, exactly as before.
 */
export function scriptChoiceLanguage(
  languages: readonly ScriptCapable[],
  learning: string | undefined,
  locale: string,
): string | undefined {
  const twoScripts = (code: string | undefined) =>
    code === undefined ? undefined : languages.find((l) => l.code === code && !!l.altScript)?.code;
  return twoScripts(learning) ?? twoScripts(locale);
}

export type LevelSaveState = "none" | "partly" | "done";

/** How much of one level is saved on this device: the lesson keys of the level against the saved set. */
export function levelSaveState(
  keys: readonly string[],
  saved: ReadonlySet<string>,
): { state: LevelSaveState; saved: number; total: number } {
  const have = keys.filter((key) => saved.has(key)).length;
  const state: LevelSaveState = keys.length > 0 && have === keys.length ? "done" : have > 0 ? "partly" : "none";
  return { state, saved: have, total: keys.length };
}
