/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ModuleView } from "@/components/academy/module-view";
import { getProgramme, listProgrammes } from "@/content/academy";
import { contentIndex } from "@/content/registry";
import { pickText } from "@/content/schema/track.schema";
import { moduleDigest } from "@/engine/academy/record";
import { UI_LOCALES, isUiLocale } from "@/i18n/config";

export function generateStaticParams() {
  return UI_LOCALES.flatMap((locale) =>
    listProgrammes().flatMap((p) => p.modules.map((m) => ({ locale, programmeId: p.id, moduleId: m.id }))),
  );
}

export async function generateMetadata(
  props: PageProps<"/[locale]/academy/[programmeId]/[moduleId]">,
): Promise<Metadata> {
  const { locale, programmeId, moduleId } = await props.params;
  const mod = getProgramme(programmeId)?.modules.find((m) => m.id === moduleId);
  return { title: mod && isUiLocale(locale) ? pickText(mod.title, locale).text : undefined };
}

/** A module page: the published hash of its definition is computed here so the device can compare. */
export default async function ModulePage(props: PageProps<"/[locale]/academy/[programmeId]/[moduleId]">) {
  const { locale, programmeId, moduleId } = await props.params;
  if (!isUiLocale(locale)) notFound();
  const programme = getProgramme(programmeId);
  const position = programme?.modules.findIndex((m) => m.id === moduleId) ?? -1;
  if (!programme || position < 0) notFound();
  const mod = programme.modules[position];
  const needsLessons = mod.evidence.some((e) => e.proof === "lesson-review" || e.proof === "sequence");
  const lessons = needsLessons
    ? contentIndex.lessons.map((l) => ({ language: l.language, id: l.id, title: l.title, level: l.level }))
    : [];
  return (
    <div className="mx-auto max-w-3xl">
      <Link
        href={`/${locale}/academy/${programme.id}`}
        className="mb-2 inline-flex min-h-11 items-center text-sm font-bold text-signal underline"
      >
        {pickText(programme.title, locale).text}
      </Link>
      <ModuleView
        programme={programme}
        module={mod}
        publishedSha256={await moduleDigest(programme, mod)}
        lessons={lessons}
        position={position}
      />
    </div>
  );
}
