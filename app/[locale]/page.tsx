/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { notFound } from "next/navigation";
import { contentIndex, getLanguage, languages } from "@/content/registry";
import { KokHome } from "@/components/kok/kok-home";
import { KOK_GATES, placesFor, type SearchItem } from "@/engine/kok/gates";
import { isUiLocale } from "@/i18n/config";
import { isTranslated, translatorFor } from "@/i18n/messages";

/** The first screen: the Kök entrance. The search list is built here, so asking needs no network. */
export default async function HomePage(props: PageProps<"/[locale]">) {
  const { locale } = await props.params;
  if (!isUiLocale(locale)) notFound();
  const t = translatorFor(locale);

  // Every place behind a gate (the lessons place leads to the language chooser), every language of
  // the school and every lesson title can be found from the entrance, on the device.
  const places: SearchItem[] = KOK_GATES.flatMap((gate) =>
    placesFor(gate, (key) => isTranslated(locale, key)).map((place) => ({
      title: t(place.titleKey),
      href: `/${locale}${place.path === "" ? "/learn" : place.path}`,
      where: t(`kok.gate.${gate}`),
      gate,
    })),
  );
  const languageItems: SearchItem[] = languages.map((language) => ({
    title: language.name,
    // Found by its own name and by the words of its code (sorani, zazaki, kurmanji, fa …).
    keywords: language.code.replace(/-/g, " "),
    href: `/${locale}/learn/${language.code}`,
    where: t("lessons.title"),
    lang: language.bcp47,
    dir: language.dir,
    gate: "learn",
  }));
  const lessons: SearchItem[] = contentIndex.lessons.map((lesson) => {
    const language = getLanguage(lesson.language);
    return {
      title: lesson.title,
      href: `/${locale}/learn/${lesson.language}/${lesson.id}`,
      where: language?.name ?? lesson.language,
      lang: language?.bcp47,
      dir: language?.dir,
      gate: "learn",
    };
  });

  return <KokHome locale={locale} items={[...places, ...languageItems, ...lessons]} />;
}
