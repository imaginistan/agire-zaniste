/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import { languageDisplay } from "@/i18n/language-display";
import { useLocale, useT } from "@/i18n/provider";

/**
 * A small label such as "in Kurmancî" shown next to text that exists only in another language
 * than the interface's, so a child never takes it for the interface language. Renders nothing
 * when the text is in the interface language.
 */
export function LanguageTag({ code }: { code: string }) {
  const t = useT();
  const locale = useLocale();
  if (code === locale) return null;
  // First-strong isolates keep the language name from reordering the sentence around it.
  const name = `\u2068${languageDisplay(code).name}\u2069`;
  return (
    <span className="ms-2 inline-block rounded-md border border-dashed border-border bg-[var(--panel-a)] px-1.5 py-0.5 align-middle text-xs font-normal text-muted">
      {t("content.shownIn", { language: name })}
    </span>
  );
}
