/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PathFollow } from "@/components/path/path-follow";
import { pathCatalogue } from "@/content/path-catalogue";
import { isUiLocale } from "@/i18n/config";
import { translatorFor } from "@/i18n/messages";

export async function generateMetadata(props: PageProps<"/[locale]/path/[id]">): Promise<Metadata> {
  const { locale } = await props.params;
  return { title: isUiLocale(locale) ? translatorFor(locale)("path.title") : undefined };
}

/**
 * The learner's screen for one path. The path itself is on this device (IndexedDB), so the page
 * is the same for every id; it only brings the titles and pictures of the school's content.
 */
export default async function PathFollowPage(props: PageProps<"/[locale]/path/[id]">) {
  const { locale, id } = await props.params;
  if (!isUiLocale(locale)) notFound();
  return <PathFollow id={id} catalogue={pathCatalogue(locale)} />;
}
