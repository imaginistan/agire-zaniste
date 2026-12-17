/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { RecordView } from "@/components/record/record-view";
import { PageTitle } from "@/components/ui/primitives";
import { listProgrammes } from "@/content/academy";
import { libraryLanguages, listBooks } from "@/content/library";
import { contentIndex, getLanguage, languages } from "@/content/registry";
import { curriculumSchema, type Curriculum } from "@/content/schema/lesson.schema";
import type { LessonInfo } from "@/engine/record/adapters";
import { LOCALE_META, isUiLocale } from "@/i18n/config";
import { translatorFor } from "@/i18n/messages";

export async function generateMetadata(props: PageProps<"/[locale]/record">): Promise<Metadata> {
  const { locale } = await props.params;
  return { title: isUiLocale(locale) ? translatorFor(locale)("record.title") : undefined };
}

async function loadCurricula(): Promise<Curriculum[]> {
  const out: Curriculum[] = [];
  for (const language of languages) {
    try {
      const raw = await readFile(path.join(process.cwd(), "content", "curriculum", `${language.code}.json`), "utf8");
      out.push(curriculumSchema.parse(JSON.parse(raw)));
    } catch {
      /* a language without a curriculum has no modules to record */
    }
  }
  return out;
}

/**
 * The living record. Static content (lesson titles and descriptions in this interface language
 * where a translation layer has them, curricula, Academy programmes, book titles) is read here;
 * everything about the person is read on the device by the client component.
 */
export default async function RecordPage(props: PageProps<"/[locale]/record">) {
  const { locale } = await props.params;
  if (!isUiLocale(locale)) notFound();
  const t = translatorFor(locale);
  const uiLang = LOCALE_META[locale].htmlLang;
  const lessons: LessonInfo[] = contentIndex.lessons.map((l) => {
    const own = getLanguage(l.language)?.bcp47 ?? "und";
    const layer = l.translations?.[locale];
    return {
      language: l.language,
      id: l.id,
      level: l.level,
      title: layer?.title ?? l.title,
      titleLang: layer?.title ? uiLang : own,
      description: layer?.description ?? l.description,
      descriptionLang: layer?.description ? uiLang : own,
    };
  });
  const bookTitles = Object.fromEntries(
    libraryLanguages().flatMap((language) => listBooks(language).map((b) => [`${language}/${b.id}`, b.title])),
  );
  return (
    <div className="mx-auto max-w-3xl">
      <PageTitle sub={t("record.subtitle")}>{t("record.title")}</PageTitle>
      <RecordView data={{ lessons, curricula: await loadCurricula(), programmes: listProgrammes(), bookTitles }} />
    </div>
  );
}
