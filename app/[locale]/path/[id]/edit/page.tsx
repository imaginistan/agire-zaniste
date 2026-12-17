/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PathEditor } from "@/components/path/path-editor";
import { pathCatalogue } from "@/content/path-catalogue";
import { isUiLocale } from "@/i18n/config";
import { translatorFor } from "@/i18n/messages";

export async function generateMetadata(props: PageProps<"/[locale]/path/[id]/edit">): Promise<Metadata> {
  const { locale } = await props.params;
  return { title: isUiLocale(locale) ? translatorFor(locale)("path.title") : undefined };
}

/** The adult's builder for one path: details, steps in order, and the content to add. */
export default async function PathEditPage(props: PageProps<"/[locale]/path/[id]/edit">) {
  const { locale, id } = await props.params;
  if (!isUiLocale(locale)) notFound();
  return <PathEditor id={id} catalogue={pathCatalogue(locale)} />;
}
