/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

"use client";

import type { ElementType, ReactNode } from "react";
import { pickText } from "@/content/schema/track.schema";
import { LanguageTag } from "@/components/ui/language-tag";
import { useLocale } from "@/i18n/provider";
import { LOCALE_META, isUiLocale } from "@/i18n/config";

type Text = Record<string, string>;

/** Picks a programme text for the interface language (English original as the labelled fallback). */
export function useAcademyText(): (text: Text) => { text: string; lang: string } {
  const locale = useLocale();
  return (text) => pickText(text as { en: string }, locale);
}

/**
 * A programme text in the interface language, or the English original labelled with its
 * language. The element carries the text's own language and direction.
 */
export function AcademyText({
  text,
  as,
  className,
  children,
}: {
  text: Text;
  as?: ElementType;
  className?: string;
  children?: ReactNode;
}) {
  const pick = useAcademyText();
  const locale = useLocale();
  const picked = pick(text);
  const Tag = as ?? "span";
  const own = picked.lang === locale;
  const dir = isUiLocale(picked.lang) ? LOCALE_META[picked.lang].dir : "ltr";
  const lang = own ? undefined : isUiLocale(picked.lang) ? LOCALE_META[picked.lang].htmlLang : picked.lang;
  // A list item keeps the page's direction (its marker must stay inside the list); its text carries its own.
  if (Tag === "li")
    return (
      <li className={className}>
        <span lang={lang} dir={own ? undefined : dir}>
          {picked.text}
        </span>
        {own ? null : <LanguageTag code={picked.lang} />}
        {children}
      </li>
    );
  return (
    <Tag className={className} lang={lang} dir={own ? undefined : dir}>
      {picked.text}
      {own ? null : <LanguageTag code={picked.lang} />}
      {children}
    </Tag>
  );
}
