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
import { contentIndex, languages } from "@/content/registry";
import { levelFromKey, levelFromLegacy } from "@/content/schema/levels";
import { DiplomaBuilder } from "@/components/diploma/diploma-builder";
import { PageTitle } from "@/components/ui/primitives";
import { isUiLocale } from "@/i18n/config";
import { isTranslated, translatorFor } from "@/i18n/messages";
import { Icon } from "@/components/art/icon";
import Link from "next/link";

export async function generateMetadata(props: PageProps<"/[locale]/diploma">): Promise<Metadata> {
  const { locale } = await props.params;
  return { title: isUiLocale(locale) ? translatorFor(locale)("diploma.title") : undefined };
}

async function loadCurricula(): Promise<Curriculum[]> {
  const out: Curriculum[] = [];
  for (const language of languages) {
    try {
      const raw = await readFile(path.join(process.cwd(), "content", "curriculum", `${language.code}.json`), "utf8");
      out.push(curriculumSchema.parse(JSON.parse(raw)));
    } catch {
      /* a language without a curriculum simply has no diploma yet */
    }
  }
  return out;
}

export default async function DiplomaPage(props: PageProps<"/[locale]/diploma">) {
  const { locale } = await props.params;
  const search = await props.searchParams;
  if (!isUiLocale(locale)) notFound();
  const t = translatorFor(locale);
  const curricula = await loadCurricula();
  const titles = Object.fromEntries(contentIndex.lessons.map((l) => [`${l.language}/${l.id}`, l.title]));
  const initialLanguage = typeof search.language === "string" ? search.language : undefined;
  // `level=2`; a link made before levels says `ageGroup=7-10` and still opens the same module.
  const initialLevel = typeof search.level === "string" ? levelFromKey(search.level) : typeof search.ageGroup === "string" ? levelFromLegacy(search.ageGroup) : undefined;

  return (
    <div>
      <PageTitle sub={t("diploma.subtitle")}>
        <span className="inline-flex items-center gap-3">
          <Icon name="star" className="h-10 w-10" /> {t("diploma.title")}
        </span>
      </PageTitle>
      {/* Advertised only where the living record speaks this interface language (docs/DECISIONS.md). */}
      {isTranslated(locale, "record.") ? (
        <Link href={`/${locale}/record`} className="cira-link mb-4 flex items-center gap-3 p-4 font-bold" data-record-link>
          <Icon name="bookmark" size={24} />
          <span>
            <span className="block">{t("record.title")}</span>
            <span className="block text-sm font-normal text-muted">{t("record.linkHint")}</span>
          </span>
        </Link>
      ) : null}
      <DiplomaBuilder locale={locale} curricula={curricula} lessonTitles={titles} initialLanguage={initialLanguage} initialLevel={initialLevel} />
    </div>
  );
}
