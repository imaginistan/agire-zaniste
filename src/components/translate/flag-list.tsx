/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

/**
 * Doubt flags as plain sentences, each with "Fix" (puts the missing number, name, term or
 * placeholder into the text, or just goes to the text) and "It is right" (dismisses it for good).
 * The helper's notes are marked as the helper's: advice, never fact.
 */
import { Icon } from "@/components/art/icon";
import { Button } from "@/components/ui/primitives";
import type { DoubtFlag } from "@/engine/translation/checks";
import type { Translate } from "@/i18n/messages";
import { languageDisplay } from "@/i18n/language-display";
import { useT } from "@/i18n/provider";

/** The sentence for a flag, with language codes written as names. */
export function flagSentence(flag: DoubtFlag, t: Translate): string {
  const vars = { ...flag.vars };
  if (typeof vars.language === "string") vars.language = vars.language === "Latn" || vars.language === "Arab" ? t(`translate.script.${vars.language}`) : languageDisplay(vars.language).name;
  return t(`translate.flag.${flag.code}`, vars);
}

export function FlagList({ flags, onFix, onDismiss, onUseWords, readOnly = false }: { flags: DoubtFlag[]; onFix: (flag: DoubtFlag) => void; onDismiss: (flag: DoubtFlag) => void; onUseWords?: (words: string[]) => void; readOnly?: boolean }) {
  const t = useT();
  if (flags.length === 0) return null;
  return (
    <ul className="space-y-2" aria-label={t("translate.flags.title")} data-flags>
      {flags.map((f) => (
        <li key={f.key} className="flex flex-wrap items-center gap-2 rounded-xl border border-sun/60 bg-surface px-3 py-2 text-sm" data-flag={f.code}>
          <Icon name="info" size={18} className="shrink-0 text-sun" />
          <span className="min-w-0 flex-1">
            {f.by === "helper" ? <strong className="me-1">{t("translate.flags.helperSays")}</strong> : null}
            {flagSentence(f, t)}
          </span>
          {readOnly ? null : (
            <span className="flex gap-2">
              <Button variant="ghost" className="px-3 py-1 text-sm" onClick={() => onFix(f)} data-fix>
                <Icon name="pencil" size={16} /> {f.suggest ? t("translate.flags.fixWith", { text: f.suggest }) : t("translate.flags.fix")}
              </Button>
              {f.code === "unknown-words" && f.words?.length && onUseWords ? (
                <Button variant="ghost" className="px-3 py-1 text-sm" onClick={() => onUseWords(f.words ?? [])} data-use-words>
                  <Icon name="check" size={16} /> {t(f.words.length > 1 ? "translate.flags.wordsRight" : "translate.flags.wordRight")}
                </Button>
              ) : null}
              <Button variant="ghost" className="px-3 py-1 text-sm" onClick={() => onDismiss(f)} data-dismiss>
                <Icon name="check" size={16} /> {t("translate.flags.right")}
              </Button>
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}
