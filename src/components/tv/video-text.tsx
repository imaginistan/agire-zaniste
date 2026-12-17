/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import { getLanguage } from "@/content/registry";
import { localText } from "@/content/schema/video.schema";
import { LanguageTag } from "@/components/ui/language-tag";
import { useLearnLanguage } from "@/hooks/use-learn-language";
import { langAttrs } from "@/i18n/language-display";
import { useLocale, useT } from "@/i18n/provider";

/** A video title or description: interface language, else the learned language, else the original, labelled. */
export function VideoText({ texts, className }: { texts: Record<string, string>; className?: string }) {
  const locale = useLocale();
  const { language } = useLearnLanguage();
  const picked = localText(texts, locale, language);
  return (
    <>
      <span className={className} {...langAttrs(picked.language)}>
        {picked.text}
      </span>
      <LanguageTag code={picked.language} />
    </>
  );
}

/** Said once on the TV page when no video has narration, subtitles or a title in the learned language. */
export function TvLanguageNote({ languagesByVideo }: { languagesByVideo: string[][] }) {
  const t = useT();
  const { language } = useLearnLanguage();
  const learned = language ? getLanguage(language) : undefined;
  if (!learned || languagesByVideo.length === 0 || languagesByVideo.some((langs) => langs.includes(learned.code))) return null;
  return (
    <p data-tv-language-note className="rounded-card border border-dashed border-border bg-surface p-4 text-muted">
      {t("tv.noneInLanguage", { language: `⁨${learned.name}⁩` })} {t("empty.askTeacher")}
    </p>
  );
}
