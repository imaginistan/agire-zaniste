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
import { AcademyText } from "@/components/academy/academy-text";
import { PaperFrame } from "@/components/academy/paper";
import { ProgrammeModules } from "@/components/academy/programme-progress";
import { Card } from "@/components/ui/primitives";
import { getProgramme, listProgrammes } from "@/content/academy";
import { pickText } from "@/content/schema/track.schema";
import { programmeHours } from "@/content/schema/academy.schema";
import { UI_LOCALES, isUiLocale } from "@/i18n/config";
import { translatorFor } from "@/i18n/messages";

export function generateStaticParams() {
  return UI_LOCALES.flatMap((locale) => listProgrammes().map((p) => ({ locale, programmeId: p.id })));
}

export async function generateMetadata(props: PageProps<"/[locale]/academy/[programmeId]">): Promise<Metadata> {
  const { locale, programmeId } = await props.params;
  const programme = getProgramme(programmeId);
  return { title: programme && isUiLocale(locale) ? pickText(programme.title, locale).text : undefined };
}

/** A programme: its modules in order with the workload and the learner's progress. */
export default async function ProgrammePage(props: PageProps<"/[locale]/academy/[programmeId]">) {
  const { locale, programmeId } = await props.params;
  if (!isUiLocale(locale)) notFound();
  const programme = getProgramme(programmeId);
  if (!programme) notFound();
  const t = translatorFor(locale);
  return (
    <div className="mx-auto max-w-3xl">
      <Link
        href={`/${locale}/academy`}
        className="mb-2 inline-flex min-h-11 items-center text-sm font-bold text-signal underline"
      >
        {t("academy.title")}
      </Link>
      <PaperFrame>
        <div className="space-y-5">
          <AcademyText as="h1" text={programme.title} className="font-read text-3xl font-semibold leading-tight" />
          <AcademyText as="p" text={programme.summary} className="font-read text-lg leading-relaxed" />
          <p className="text-sm font-bold">
            {t("academy.level", { level: programme.level })} ·{" "}
            {t("academy.modules", { count: programme.modules.length })} ·{" "}
            {t("academy.hours", { hours: programmeHours(programme) })}
          </p>
          <ProgrammeModules programme={programme} />
          <Card className="space-y-2 text-sm">
            <p>
              <span className="font-bold">{t("academy.participation")}: </span>
              <AcademyText text={programme.participation} />
            </p>
            <p>
              <span className="font-bold">{t("academy.qualityAssurance")}: </span>
              <AcademyText text={programme.qualityAssurance} />
            </p>
            <p className="text-muted">{t("academy.creditsNote")}</p>
          </Card>
        </div>
      </PaperFrame>
    </div>
  );
}
