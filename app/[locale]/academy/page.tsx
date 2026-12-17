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
import { Icon } from "@/components/art/icon";
import { RowChev } from "@/components/kok/row-chev";
import { AcademyText } from "@/components/academy/academy-text";
import { Card, PageTitle } from "@/components/ui/primitives";
import { listProgrammes } from "@/content/academy";
import { programmeHours } from "@/content/schema/academy.schema";
import { UI_LOCALES, isUiLocale } from "@/i18n/config";
import { isTranslated, translatorFor } from "@/i18n/messages";

export function generateStaticParams() {
  return UI_LOCALES.map((locale) => ({ locale }));
}

export async function generateMetadata(props: PageProps<"/[locale]/academy">): Promise<Metadata> {
  const { locale } = await props.params;
  return { title: isUiLocale(locale) ? translatorFor(locale)("academy.title") : undefined };
}

/** The Academy's first page: what it is, the honest line about recognition, and the programmes. */
export default async function AcademyPage(props: PageProps<"/[locale]/academy">) {
  const { locale } = await props.params;
  if (!isUiLocale(locale)) notFound();
  const t = translatorFor(locale);
  const programmes = listProgrammes();
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageTitle sub={t("academy.sub")}>
        <span className="inline-flex items-center gap-3">
          <Icon name="cap" className="h-10 w-10" /> {t("academy.title")}
        </span>
      </PageTitle>
      <div className="font-read space-y-3 text-lg leading-relaxed">
        <p>{t("academy.purpose")}</p>
        <p>{t("academy.how")}</p>
      </div>
      <Card className="border-2 border-signal">
        <p className="font-read text-lg font-semibold leading-relaxed" data-honest-line>
          {t("academy.honest")}
        </p>
      </Card>

      <section aria-labelledby="programmes-h" className="space-y-3">
        <h2 id="programmes-h" className="kok-sec-h">
          {t("academy.programmes")}
        </h2>
        <ul className="kok-rows">
          {programmes.map((p) => (
            <li key={p.id}>
              <Link href={`/${locale}/academy/${p.id}`} className="kok-row kok-row-plain" data-programme={p.id}>
                <span className="kok-row-t">
                  <AcademyText as="span" text={p.title} className="kok-row-h" />
                  <AcademyText as="span" text={p.summary} className="kok-row-sub" />
                  <span className="kok-row-meta">
                    {t("academy.level", { level: p.level })} · {t("academy.modules", { count: p.modules.length })} · {t("academy.hours", { hours: programmeHours(p) })}
                  </span>
                  {p.needsReview ? <span className="kok-row-note">{t("academy.draft")}</span> : null}
                </span>
                <RowChev />
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <ul className="kok-rows">
        <li>
          <Link href={`/${locale}/academy/record`} className="kok-row kok-row-plain">
            <span className="kok-row-h">{t("academy.record.title")}</span>
            <RowChev />
          </Link>
        </li>
        <li>
          <Link href={`/${locale}/academy/review`} className="kok-row kok-row-plain">
            <span className="kok-row-h">{t("academy.review.title")}</span>
            <RowChev />
          </Link>
        </li>
        {/* Advertised only where the living record speaks this interface language (docs/DECISIONS.md). */}
        {isTranslated(locale, "record.") ? (
          <li>
            <Link href={`/${locale}/record`} className="kok-row kok-row-plain" data-record-link>
              <span className="kok-row-h">{t("record.title")}</span>
              <RowChev />
            </Link>
          </li>
        ) : null}
      </ul>
    </div>
  );
}
