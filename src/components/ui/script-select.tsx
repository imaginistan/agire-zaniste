/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import { usePathname } from "next/navigation";
import { useId } from "react";
import { languages } from "@/content/registry";
import { learnLanguageFromPath } from "@/engine/learn-language";
import { scriptChoiceLanguage } from "@/engine/menu-choices";
import { useLearnLanguage } from "@/hooks/use-learn-language";
import { useScriptChoice } from "@/hooks/use-script-choice";
import type { UiLocale } from "@/i18n/config";
import { useT } from "@/i18n/provider";
import { scriptLabel, scriptView, type ScriptChoice } from "@/i18n/script/lesson-script";

const CODES = languages.map((l) => l.code);

/** The one control for the script of a language that has two ("Abc" or "ئەبج"); the choice is stored where it always was. */
function ScriptField({ code, className }: { code: string; className: string }) {
  const t = useT();
  const id = useId();
  const [choice, setChoice] = useScriptChoice(code);
  const language = languages.find((l) => l.code === code);
  if (!language?.altScript) return null;
  const options: ScriptChoice[] = ["primary", "alt"];
  return (
    <div className={`kok-select ${className}`} data-script-select-field={code}>
      <label htmlFor={`${id}-s`}>{t("script.toggle")}</label>
      <select
        id={`${id}-s`}
        value={choice}
        onChange={(event) => setChoice(event.target.value as ScriptChoice)}
        aria-describedby={`${id}-h`}
        data-script-select={code}
      >
        {options.map((option) => {
          const view = scriptView(language, option);
          return (
            <option key={option} value={option} lang={view.lang} dir="ltr">
              {scriptLabel(view.script)}
            </option>
          );
        })}
      </select>
      <span className="help" id={`${id}-h`} lang={language.bcp47} dir={language.dir}>
        {language.name}
      </span>
    </div>
  );
}

/**
 * The script choice for the menu and for settings: shown only when the language being learned, or
 * else the interface language, really has a second script (src/engine/menu-choices.ts). Nothing
 * is rendered otherwise, so a person who needs no choice never sees one.
 */
export function ScriptSelect({ locale, className = "" }: { locale: UiLocale; className?: string }) {
  const pathname = usePathname() ?? `/${locale}`;
  const { language: stored } = useLearnLanguage();
  const code = scriptChoiceLanguage(languages, learnLanguageFromPath(pathname, CODES) ?? stored, locale);
  return code ? <ScriptField code={code} className={className} /> : null;
}
