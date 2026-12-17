/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import { useSettings } from "@/hooks/use-settings";
import type { ScriptChoice } from "@/i18n/script/lesson-script";

/** The learner's script choice per content language, remembered on the device. */
export function useScriptChoice(languageCode: string): [ScriptChoice, (next: ScriptChoice) => void] {
  const { settings, update } = useSettings();
  const choice = settings?.scripts?.[languageCode] ?? "primary";
  const setChoice = (next: ScriptChoice) => {
    void update({ scripts: { ...(settings?.scripts ?? {}), [languageCode]: next } });
  };
  return [choice, setChoice];
}
