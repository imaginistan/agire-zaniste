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
import { ReviewView } from "@/components/academy/review-view";
import { PageTitle } from "@/components/ui/primitives";
import { listProgrammes } from "@/content/academy";
import { isUiLocale } from "@/i18n/config";
import { translatorFor } from "@/i18n/messages";

export async function generateMetadata(props: PageProps<"/[locale]/academy/review">): Promise<Metadata> {
  const { locale } = await props.params;
  return { title: isUiLocale(locale) ? translatorFor(locale)("academy.review.title") : undefined };
}

export default async function ReviewPage(props: PageProps<"/[locale]/academy/review">) {
  const { locale } = await props.params;
  if (!isUiLocale(locale)) notFound();
  const t = translatorFor(locale);
  return (
    <div className="mx-auto max-w-3xl">
      <Link
        href={`/${locale}/academy`}
        className="mb-2 inline-flex min-h-11 items-center text-sm font-bold text-signal underline"
      >
        {t("academy.title")}
      </Link>
      <PageTitle>{t("academy.review.title")}</PageTitle>
      <ReviewView programmes={listProgrammes()} />
    </div>
  );
}
