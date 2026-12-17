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
import { curriculumSchema, type Curriculum } from "@/content/schema/lesson.schema";
import { LEVELS, levelKey } from "@/content/schema/levels";
import { getLanguage, languages, listLessons } from "@/content/registry";
import { LanguageLessons, type LessonFolder } from "@/components/lessons/language-lessons";
import { orderLessons } from "@/engine/learning-path";
import { UI_LOCALES, isUiLocale } from "@/i18n/config";
import { translatorFor } from "@/i18n/messages";

export function generateStaticParams() {
  return UI_LOCALES.flatMap((locale) => languages.map((l) => ({ locale, language: l.code })));
}

export async function generateMetadata(props: PageProps<"/[locale]/learn/[language]">): Promise<Metadata> {
  const { locale, language } = await props.params;
  const found = getLanguage(language);
  return isUiLocale(locale) && found ? { title: `${found.name} · ${translatorFor(locale)("lessons.title")}` } : {};
}

async function loadCurriculum(code: string): Promise<Curriculum | null> {
  try {
    const raw = await readFile(path.join(process.cwd(), "content", "curriculum", `${code}.json`), "utf8");
    return curriculumSchema.parse(JSON.parse(raw));
  } catch {
    return null;
  }
}

/**
 * The lessons of one language: one list for everyone, grouped by subject (docs/DECISIONS.md #68).
 * Nothing here asks an age; each lesson only carries a quiet level number.
 */
export default async function LanguagePage(props: PageProps<"/[locale]/learn/[language]">) {
  const { locale, language: code } = await props.params;
  if (!isUiLocale(locale)) notFound();
  const language = getLanguage(code);
  if (!language) notFound();
  const curriculum = await loadCurriculum(language.code);

  const folders: LessonFolder[] = LEVELS.map((level) => {
    const lessons = listLessons(language.code, level);
    const group = curriculum?.levels[levelKey(level) as "1" | "2" | "3"];
    const byId = new Map(lessons.map((l) => [l.id, l]));
    const order = orderLessons(
      lessons.map((l) => l.id),
      group?.lessonIds ?? [],
    );
    const stops = order.map((id) => ({ id, title: byId.get(id)?.title ?? id, href: `/${locale}/learn/${language.code}/${id}` }));
    return { level, stops, lessons, moduleLessonIds: group?.lessonIds ?? lessons.map((l) => l.id) };
  });

  return <LanguageLessons locale={locale} language={language} folders={folders} />;
}
