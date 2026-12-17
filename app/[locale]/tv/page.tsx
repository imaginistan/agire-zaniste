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
import { listVideos } from "@/content/tv";
import { Icon } from "@/components/art/icon";
import { RowChev } from "@/components/kok/row-chev";
import { PageTitle, Picture } from "@/components/ui/primitives";
import { formatDuration } from "@/engine/media-sync";
import { TvLanguageNote, VideoText } from "@/components/tv/video-text";
import { UI_LOCALES, isUiLocale } from "@/i18n/config";
import { translatorFor } from "@/i18n/messages";

export function generateStaticParams() {
  return UI_LOCALES.map((locale) => ({ locale }));
}

export async function generateMetadata(props: PageProps<"/[locale]/tv">): Promise<Metadata> {
  const { locale } = await props.params;
  return { title: isUiLocale(locale) ? translatorFor(locale)("tv.title") : undefined };
}

export default async function TvPage(props: PageProps<"/[locale]/tv">) {
  const { locale } = await props.params;
  if (!isUiLocale(locale)) notFound();
  const t = translatorFor(locale);
  const videos = listVideos();

  return (
    <div className="space-y-6">
      <PageTitle sub={t("tv.subtitle")}>
        <span className="inline-flex items-center gap-3">
          <Icon name="tv" className="h-10 w-10" /> {t("tv.title")}
        </span>
      </PageTitle>
      <Link href={`/${locale}/media-studio`} className="kok-action">
        <Icon name="mic" className="h-6 w-6" /> {t("media.open")}
      </Link>
      {videos.length === 0 ? <p className="text-muted">{t("tv.empty")}</p> : null}
      <TvLanguageNote
        languagesByVideo={videos.map((v) => [...new Set([...Object.keys(v.title), ...v.audioTracks.map((a) => a.language), ...v.subtitles.map((s) => s.language)])])}
      />
      <ul className="kok-rows two">
        {videos.map((video) => {
          return (
            <li key={video.id}>
              <Link href={`/${locale}/tv/${video.id}`} className="kok-row" data-video={video.id}>
                <span className="kok-row-pic">
                  <Picture emoji={video.poster} className="text-5xl" />
                  <span className="kok-row-time" dir="ltr">
                    {formatDuration(video.durationSeconds)}
                  </span>
                </span>
                <span className="kok-row-t">
                  <VideoText texts={video.title} className="kok-row-h" />
                  <span className="kok-row-sub">
                    <VideoText texts={video.description} />
                  </span>
                  <span className="kok-row-meta">
                    {t("tv.watch")} · {t(`level.${video.level}`)} · {t(`subject.${video.subject}`)}
                  </span>
                </span>
                <RowChev />
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
