/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MyLessonPlayer } from "@/components/studio/my-lesson-player";
import { isUiLocale } from "@/i18n/config";
import { translatorFor } from "@/i18n/messages";

export async function generateMetadata(props: PageProps<"/[locale]/studio/play">): Promise<Metadata> {
  const { locale } = await props.params;
  return { title: isUiLocale(locale) ? translatorFor(locale)("contrib.play.title") : undefined };
}

/**
 * Plays a lesson that exists only on this device (made in the workshop and kept). The page is the
 * same for every such lesson, so it is cached once for offline use; the lesson comes from IndexedDB.
 */
export default async function MyLessonPage(props: PageProps<"/[locale]/studio/play">) {
  const { locale } = await props.params;
  if (!isUiLocale(locale)) notFound();
  return <MyLessonPlayer locale={locale} />;
}
