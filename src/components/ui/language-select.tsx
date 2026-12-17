/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import { usePathname, useRouter } from "next/navigation";
import { useId } from "react";
import { languages } from "@/content/registry";
import { learnLanguageFromPath, pathForLearnLanguage, pathForLocale } from "@/engine/learn-language";
import { ENTRANCE_ORDER } from "@/engine/kok/entrance";
import { isGrowingLocale } from "@/engine/kok/gates";
import { useLearnLanguage } from "@/hooks/use-learn-language";
import { LOCALE_META, type UiLocale } from "@/i18n/config";
import { translatorFor } from "@/i18n/messages";
import { useT } from "@/i18n/provider";
import { keepLocale } from "@/lib/storage/locale-choice";

const CODES = languages.map((l) => l.code);

/** The mark that stands after the name of an interface language that is still growing (the sprout of the entrance). */
export const GROWING_MARK = "\u{1F331}";

/**
 * The interface language as ONE native select: every option is written in its own language and
 * script (no flags), and a language that is still growing carries the sprout, as it did on the
 * buttons it replaces. Choosing changes the screen at once and keeps the page, its query and its
 * fragment; the choice is kept on this device like the entrance's. Used in the menu and in settings.
 */
export function LanguageSelect({ locale, className = "" }: { locale: UiLocale; className?: string }) {
  const t = useT();
  const router = useRouter();
  const pathname = usePathname() ?? `/${locale}`;
  const id = useId();

  function choose(next: UiLocale) {
    // The same choice as the entrance: kept on this device for the bare address.
    keepLocale(next);
    if (next === locale) return;
    router.push(pathForLocale(pathname, window.location.search, window.location.hash, next));
  }

  return (
    <div className={`kok-select ${className}`} data-language-select-field="">
      <label htmlFor={`${id}-s`}>{t("lang.interface")}</label>
      <select
        id={`${id}-s`}
        value={locale}
        onChange={(event) => choose(event.target.value as UiLocale)}
        aria-describedby={`${id}-h ${id}-g`}
        data-ui-language=""
      >
        {ENTRANCE_ORDER.map((code) => (
          <option
            key={code}
            value={code}
            lang={LOCALE_META[code].htmlLang}
            dir={LOCALE_META[code].dir}
            data-ui-locale={code}
            data-grow={isGrowingLocale(code) ? "" : undefined}
            title={isGrowingLocale(code) ? translatorFor(code)("kok.growing") : undefined}
          >
            {LOCALE_META[code].name}
            {isGrowingLocale(code) ? ` ${GROWING_MARK}` : ""}
          </option>
        ))}
      </select>
      <span className="help" id={`${id}-h`}>
        {t("menu.changesAtOnce")}
      </span>
      <span className="help" id={`${id}-g`}>
        <span aria-hidden="true">{GROWING_MARK}</span>
        {t("menu.growingLegend")}
      </span>
    </div>
  );
}

/**
 * The language being learned as one native select (it was a row of buttons in the language sheet).
 * Choosing stores it on this device and moves a page that names a language to the same place in the
 * new one, as before. The interface language is never an input: nothing is derived from it.
 */
export function LearnLanguageSelect({ locale, className = "" }: { locale: UiLocale; className?: string }) {
  const t = useT();
  const router = useRouter();
  const pathname = usePathname() ?? `/${locale}`;
  const { language: stored, choose } = useLearnLanguage();
  const id = useId();
  const learning = learnLanguageFromPath(pathname, CODES) ?? stored ?? "";

  async function change(code: string) {
    await choose(code);
    const next = pathForLearnLanguage(pathname, code);
    if (next) router.push(next);
  }

  return (
    <div className={`kok-select ${className}`} data-learn-select-field="">
      <label htmlFor={`${id}-s`}>{t("lang.learning")}</label>
      <select
        id={`${id}-s`}
        value={learning}
        onChange={(event) => void change(event.target.value)}
        aria-describedby={`${id}-h`}
        data-learn-select=""
      >
        {learning === "" ? (
          <option value="" disabled>
            —
          </option>
        ) : null}
        {languages.map((l) => (
          <option key={l.code} value={l.code} lang={l.bcp47} dir={l.dir} data-learn-language={l.code}>
            {l.name}
          </option>
        ))}
      </select>
      <span className="help" id={`${id}-h`}>
        {t("menu.learnChangesAtOnce")}
      </span>
    </div>
  );
}
