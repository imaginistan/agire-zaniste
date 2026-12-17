/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { Icon } from "@/components/art/icon";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { localText } from "@/content/schema/video.schema";
import { getVideo, listVideos } from "@/content/tv";
import { VideoPlayer } from "@/components/tv/video-player";
import { UI_LOCALES, isUiLocale } from "@/i18n/config";
import { translatorFor } from "@/i18n/messages";

export function generateStaticParams() {
  return UI_LOCALES.flatMap((locale) => listVideos().map((video) => ({ locale, videoId: video.id })));
}

export async function generateMetadata(props: PageProps<"/[locale]/tv/[videoId]">): Promise<Metadata> {
  const { locale, videoId } = await props.params;
  const video = getVideo(videoId);
  return { title: video ? localText(video.title, locale).text : videoId };
}

export default async function WatchPage(props: PageProps<"/[locale]/tv/[videoId]">) {
  const { locale, videoId } = await props.params;
  if (!isUiLocale(locale)) notFound();
  const video = getVideo(videoId);
  if (!video) notFound();
  const t = translatorFor(locale);
  return (
    <div className="space-y-4">
      <Link href={`/${locale}/tv`} className="cira-tile inline-flex rounded-xl px-3 py-2 font-bold">
        <Icon name="arrowLeft" size={22} className="rtl:-scale-x-100" />
        <span className="ms-2">{t("tv.title")}</span>
      </Link>
      <VideoPlayer video={video} pageUrl={`/${locale}/tv/${video.id}`} />
    </div>
  );
}
