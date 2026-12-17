/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { WordGarden } from "@/components/garden/word-garden";
import { LEXICON_LANGUAGES } from "@/lib/lexicon/lexicon";
import { UI_LOCALES, isUiLocale } from "@/i18n/config";
import { translatorFor } from "@/i18n/messages";
import { RememberLearnLanguage } from "@/hooks/use-learn-language";

export function generateStaticParams() {
  return UI_LOCALES.flatMap((locale) => LEXICON_LANGUAGES.map((language) => ({ locale, language })));
}

export async function generateMetadata(props: PageProps<"/[locale]/garden/[language]">): Promise<Metadata> {
  const { locale } = await props.params;
  return isUiLocale(locale) ? { title: translatorFor(locale)("garden.title") } : {};
}

export default async function GardenPage(props: PageProps<"/[locale]/garden/[language]">) {
  const { locale, language } = await props.params;
  if (!isUiLocale(locale) || !LEXICON_LANGUAGES.includes(language)) notFound();
  return (
    <>
      <RememberLearnLanguage code={language} />
      <WordGarden language={language} />
    </>
  );
}
