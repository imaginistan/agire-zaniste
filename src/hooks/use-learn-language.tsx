/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import { useCallback, useEffect } from "react";
import { languages } from "@/content/registry";
import { chosenLearnLanguage } from "@/engine/learn-language";
import { useSettings } from "@/hooks/use-settings";

const CODES = languages.map((l) => l.code);

/**
 * The learned language stored on this device. `ready` is false until IndexedDB has answered, so a
 * screen can wait instead of guessing; `language` is undefined until the child has chosen one.
 */
export function useLearnLanguage(): { ready: boolean; language: string | undefined; choose: (code: string) => Promise<void> } {
  const { settings, update } = useSettings();
  const choose = useCallback((code: string) => update({ learnLanguage: code }), [update]);
  return { ready: settings !== null, language: settings ? chosenLearnLanguage(settings.learnLanguage, CODES) : undefined, choose };
}

/** Remembers the language of the page being opened (a learn, garden or poster page). Renders nothing. */
export function RememberLearnLanguage({ code }: { code: string }) {
  const { settings, update } = useSettings();
  useEffect(() => {
    if (settings && settings.learnLanguage !== code && CODES.includes(code)) void update({ learnLanguage: code });
  }, [settings, update, code]);
  return null;
}
