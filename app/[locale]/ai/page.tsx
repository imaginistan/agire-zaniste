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
import { TrackView } from "@/components/tracks/track-view";
import { PageTitle } from "@/components/ui/primitives";
import { contentIndex, languages } from "@/content/registry";
import { getTrack } from "@/content/tracks";
import { UI_LOCALES, isUiLocale } from "@/i18n/config";
import { translatorFor } from "@/i18n/messages";

export function generateStaticParams() {
  return UI_LOCALES.map((locale) => ({ locale }));
}

export async function generateMetadata(props: PageProps<"/[locale]/ai">): Promise<Metadata> {
  const { locale } = await props.params;
  return { title: isUiLocale(locale) ? translatorFor(locale)("ai.card") : undefined };
}

export default async function Page(props: PageProps<"/[locale]/ai">) {
  const { locale } = await props.params;
  if (!isUiLocale(locale)) notFound();
  const track = getTrack("ai");
  if (!track) notFound();
  const t = translatorFor(locale);
  const used = new Set(track.levels.flatMap((level) => level.units.flatMap((u) => Object.entries(u.lessons).flatMap(([lang, ids]) => ids.map((id) => `${lang}/${id}`)))));
  const titles = Object.fromEntries(contentIndex.lessons.filter((l) => used.has(`${l.language}/${l.id}`)).map((l) => [`${l.language}/${l.id}`, l.title]));
  // Every learnable language is offered; a language without track lessons gets an honest empty state.
  const trackLanguages = languages.map(({ code, name, bcp47, dir }) => ({ code, name, bcp47, dir }));
  return (
    <div className="space-y-6">
      <PageTitle sub={t("ai.cardSub")}>
        <span className="inline-flex items-center gap-3">
          <Icon name="robot" className="h-10 w-10" /> {t("ai.card")}
        </span>
      </PageTitle>
      <TrackView track={track} locale={locale} languages={trackLanguages} titles={titles} />
    </div>
  );
}
