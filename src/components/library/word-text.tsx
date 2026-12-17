/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import { useCallback, useState } from "react";
import type { Language } from "@/content/schema/lesson.schema";
import type { LexiconConcept } from "@/content/schema/lexicon.schema";
import { WordCard } from "@/components/library/word-card";
import { Formula } from "@/components/ui/formula";
import { splitFormulas } from "@/engine/formula";
import { tokenize } from "@/engine/reader";
import { findWord } from "@/lib/lexicon/lexicon";

export interface SelectedWord {
  word: string;
  concept: LexiconConcept | undefined;
}

/**
 * Running text in which every word is a button that opens the dictionary card. Words the lexicon
 * knows are underlined. Formulas ($…$, $$…$$) are typeset and are not words. Used by the library
 * reader and inside lessons.
 */
export function WordText({ text, language, onWord }: { text: string; language: Language; onWord: (s: SelectedWord) => void }) {
  return (
    <span data-words lang={language.bcp47} dir={language.dir}>
      {splitFormulas(text).map((segment, s) =>
        segment.kind === "math" ? (
          <Formula key={s} tex={segment.tex} display={segment.display} />
        ) : (
          tokenize(segment.text).map((token, i) => {
            if (!token.word) return <span key={`${s}-${i}`}>{token.text}</span>;
            const concept = findWord(token.text, language.code);
            return (
              <button
                key={`${s}-${i}`}
                type="button"
                data-word={token.text}
                onClick={(e) => {
                  // Inside a lesson card the surrounding area plays the recording; the word opens its card only.
                  e.stopPropagation();
                  onWord({ word: token.text, concept });
                }}
                className={`rounded-md px-0.5 transition hover:bg-white/10 focus-visible:bg-white/10 ${
                  concept ? "underline decoration-[var(--signal)] decoration-dotted decoration-2 underline-offset-[6px]" : ""
                }`}
              >
                {token.text}
              </button>
            );
          })
        ),
      )}
    </span>
  );
}

/** State and card for tap-a-word: `card` is the open WordCard (or null) to render once per screen. */
export function useWordCard(language: Language) {
  const [selected, setSelected] = useState<SelectedWord | null>(null);
  const close = useCallback(() => setSelected(null), []);
  const card = selected ? <WordCard word={selected.word} concept={selected.concept} language={language} onClose={close} /> : null;
  return { onWord: setSelected, card, close };
}
