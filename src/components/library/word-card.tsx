/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";
import { Icon } from "@/components/art/icon";
import { useEffect, useRef } from "react";
import type { Language } from "@/content/schema/lesson.schema";
import { languages } from "@/content/registry";
import type { LexiconConcept } from "@/content/schema/lexicon.schema";
import { Button, Picture } from "@/components/ui/primitives";
import { useLocale, useT } from "@/i18n/provider";
import { playCardAudio } from "@/lib/audio/player";
import { langAttrs } from "@/i18n/language-display";
import { cleanToken, lexiconKey, meaningIn, needsExpert } from "@/lib/lexicon/lexicon";

/**
 * The card that opens when a child taps a word: the picture, its meaning in the interface
 * language (or an honest "no meaning in your language yet", never another language), the same
 * word in the other languages of the dictionary on request, and a listen button.
 * The word is spoken once when the card opens (speech voice if the device has one, otherwise a tone).
 */
export function WordCard({
  word,
  concept,
  language,
  onClose,
}: {
  word: string;
  concept: LexiconConcept | undefined;
  language: Language;
  onClose: () => void;
}) {
  const t = useT();
  const locale = useLocale();
  const close = useRef<HTMLButtonElement>(null);
  const speechLang = language.speechLang ?? language.bcp47;
  const headword = concept?.words[language.code] ?? word;

  useEffect(() => {
    close.current?.focus();
    void playCardAudio({ text: headword }, { speechLang });
  }, [headword, speechLang]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const meaning = concept ? meaningIn(concept, locale, language.code) : undefined;
  const others = concept
    ? languages.filter((l) => l.code !== language.code && l.code !== locale && concept.words[l.code])
    : [];

  return (
    <div className="fixed inset-x-3 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-40 mx-auto max-w-md md:bottom-6">
      <div
        role="dialog"
        aria-modal="false"
        aria-label={t("library.word.title")}
        className="cira-card p-4"
      >
        <div className="flex items-start gap-4">
          {concept ? <Picture emoji={concept.emoji} alt={headword} className="text-6xl" /> : null}
          <div className="min-w-0 flex-1">
            <p className="text-3xl font-extrabold" lang={language.bcp47} dir={language.dir}>
              {cleanToken(word)}
            </p>
            {concept && lexiconKey(headword, language.code) !== lexiconKey(cleanToken(word), language.code) ? (
              <p className="text-lg text-muted" lang={language.bcp47} dir={language.dir}>
                {headword}
              </p>
            ) : null}
            {meaning ? (
              <p className="mt-1" data-word-meaning>
                <span className="text-sm font-bold text-muted">{t("library.word.meaning")}: </span>
                <span className="text-xl font-bold" {...langAttrs(locale)}>
                  {meaning}
                </span>
              </p>
            ) : concept && locale !== language.code ? (
              <p className="mt-1 text-muted" data-word-no-meaning>
                {t("library.word.noMeaning")}
              </p>
            ) : null}
            {!concept ? <p className="mt-1 text-muted">{t("library.word.unknown")}</p> : null}
            {concept && needsExpert(concept, language.code) ? (
              <p className="mt-1 w-fit rounded-md border border-dashed border-border px-2 py-0.5 text-xs text-muted">
                {t("library.word.draft")}
              </p>
            ) : null}
          </div>
        </div>
        {others.length > 0 ? (
          <details className="mt-3">
            <summary className="cursor-pointer text-sm font-bold text-muted">{t("library.word.inOther")}</summary>
            <ul className="mt-1 flex flex-wrap gap-2">
              {others.map((l) => (
                <li key={l.code} className="rounded-lg border border-border bg-surface px-2 py-1 text-sm">
                  <span className="text-muted">{l.name}: </span>
                  <span className="font-bold" lang={l.bcp47} dir={l.dir}>
                    {concept!.words[l.code]}
                  </span>
                </li>
              ))}
            </ul>
          </details>
        ) : null}
        <div className="mt-4 flex gap-2">
          <Button
            variant="secondary"
            className="flex-1"
            onClick={() => void playCardAudio({ text: headword }, { speechLang })}
          >
            <Icon name="sound" size={20} /> {t("library.word.listen")}
          </Button>
          <Button ref={close} variant="ghost" onClick={onClose}>
            {t("library.word.close")}
          </Button>
        </div>
      </div>
    </div>
  );
}
