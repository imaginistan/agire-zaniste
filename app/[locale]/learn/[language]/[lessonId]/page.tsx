/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { lessonSchema } from "@/content/schema/lesson.schema";
import { contentIndex, findLessonEntry, getLanguage, listLessons } from "@/content/registry";
import { isLegacyFolder } from "@/content/schema/levels";
import { OverlaidPlayer } from "@/components/studio/overlaid-player";
import { nextInSequence } from "@/engine/levels";
import { UI_LOCALES, isUiLocale } from "@/i18n/config";
import { lessonCredits } from "@/content/credits";
import { AttributionPanel } from "@/components/attribution/attribution";
import { PartCreditsProvider } from "@/components/attribution/credited-image";

export function generateStaticParams() {
  return UI_LOCALES.flatMap((locale) =>
    contentIndex.lessons.map((l) => ({ locale, language: l.language, lessonId: l.id })),
  );
}

export async function generateMetadata(props: PageProps<"/[locale]/learn/[language]/[lessonId]">): Promise<Metadata> {
  const { language, lessonId } = await props.params;
  const entry = findLessonEntry(language, lessonId);
  return { title: entry?.title ?? lessonId };
}

export default async function LessonPage(props: PageProps<"/[locale]/learn/[language]/[lessonId]">) {
  const { locale, language: code, lessonId } = await props.params;
  if (!isUiLocale(locale)) notFound();
  // An old address that named a folder instead of a lesson is the language's list now (proxy.ts redirects the same way before this runs).
  if (isLegacyFolder(lessonId)) redirect(`/${locale}/learn/${code}`);
  const language = getLanguage(code);
  const entry = findLessonEntry(code, lessonId);
  if (!language || !entry) notFound();

  const raw = await readFile(path.join(process.cwd(), "content", entry.path), "utf8");
  const lesson = lessonSchema.parse(JSON.parse(raw));

  // One sequence for the whole language: after the last lesson of a level comes the first of the next.
  const next = nextInSequence(listLessons(code), lessonId);
  const list = `/${locale}/learn/${code}`;

  // Its own record plus the credits of the files it uses (CREDITS.json), resolved at build time.
  const nextHref = next ? `${list}/${next.id}` : undefined;
  const credits = lessonCredits(lesson);
  if (!credits) return <OverlaidPlayer lesson={lesson} language={language} backHref={list} nextHref={nextHref} />;
  return (
    <div className="space-y-6">
      <PartCreditsProvider parts={credits.parts}>
        <OverlaidPlayer lesson={lesson} language={language} backHref={list} nextHref={nextHref} />
      </PartCreditsProvider>
      <AttributionPanel record={credits} own={{ licence: lesson.license, name: lesson.contributor.name }} />
    </div>
  );
}
