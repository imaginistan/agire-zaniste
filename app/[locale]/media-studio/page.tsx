/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Icon } from "@/components/art/icon";
import { MediaStudio } from "@/components/media-studio/media-studio";
import { PosterExhibit } from "@/components/poster/poster-exhibit";
import { PageTitle } from "@/components/ui/primitives";
import { UI_LOCALES, isUiLocale } from "@/i18n/config";
import { translatorFor } from "@/i18n/messages";

export function generateStaticParams() {
  return UI_LOCALES.map((locale) => ({ locale }));
}

export async function generateMetadata(props: PageProps<"/[locale]/media-studio">): Promise<Metadata> {
  const { locale } = await props.params;
  return { title: isUiLocale(locale) ? translatorFor(locale)("media.title") : undefined };
}

export default async function MediaStudioPage(props: PageProps<"/[locale]/media-studio">) {
  const { locale } = await props.params;
  if (!isUiLocale(locale)) notFound();
  const t = translatorFor(locale);
  return (
    <div className="space-y-6">
      <PageTitle sub={t("media.subtitle")}>
        <span className="inline-flex items-center gap-3">
          <Icon name="mic" className="h-10 w-10" /> {t("media.title")}
        </span>
      </PageTitle>
      <MediaStudio />
      <PosterExhibit />
    </div>
  );
}
