/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import { Icon } from "@/components/art/icon";
import type { Lesson } from "@/content/schema/lesson.schema";
import { LanguageTag } from "@/components/ui/language-tag";
import { RichText } from "@/components/ui/rich-text";
import { meaningOf, resolveHelper, type HelperRef } from "@/engine/translation";
import { langAttrs } from "@/i18n/language-display";
import { useLocale, useT } from "@/i18n/provider";

/**
 * Helper text of a lesson (title, hint, explanation, group label) in the interface language when
 * the lesson's translation layer has it; otherwise the original as displayed (`original`, already
 * in the child's script) with its own lang/dir and a "in <language>" label. Never a third language.
 */
export function HelperText({
  lesson,
  helper,
  original,
  view,
  className,
}: {
  lesson: Lesson;
  helper: HelperRef;
  original: string | undefined;
  /** lang/dir of the original as displayed (script choice). */
  view: { lang: string; dir: "ltr" | "rtl" };
  className?: string;
}) {
  const locale = useLocale();
  const resolved = resolveHelper(lesson, locale, helper, original);
  if (!resolved) return null;
  const attrs = resolved.language === lesson.language ? view : langAttrs(resolved.language);
  return (
    <>
      <span className={className} {...attrs} data-helper={helper.field} data-helper-lang={resolved.language}>
        <RichText text={resolved.text} />
      </span>
      {resolved.fallback ? <LanguageTag code={lesson.language} /> : null}
    </>
  );
}

/** The meaning of taught text in the interface language, shown under it once the child asks. */
export function Meaning({ lesson, helper, show }: { lesson: Lesson; helper: HelperRef; show: boolean }) {
  const locale = useLocale();
  const text = show ? meaningOf(lesson, locale, helper) : undefined;
  if (!text) return null;
  return (
    <span className="block text-base font-normal text-muted" {...langAttrs(locale)} data-meaning>
      <RichText text={text} />
    </span>
  );
}

/** "In my language": reveals the meanings of the current card. Only shown when there is something to reveal. */
export function MeaningToggle({ on, onChange }: { on: boolean; onChange: (on: boolean) => void }) {
  const t = useT();
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={() => onChange(!on)}
      data-meaning-toggle
      className={`touch-xl inline-flex min-h-12 items-center gap-2 rounded-card border-2 px-3 py-2 text-sm font-bold ${on ? "border-[var(--signal)] text-success-ink" : "border-border text-muted"}`}
    >
      <Icon name="chat" size={20} /> {t("game.myLanguage")}
    </button>
  );
}
