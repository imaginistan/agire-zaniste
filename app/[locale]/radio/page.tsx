/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { RadioTower } from "@/components/radio/radio-tower";
import { libraryLanguages, listBooks } from "@/content/library";
import { isUiLocale } from "@/i18n/config";
import { translatorFor } from "@/i18n/messages";

export async function generateMetadata(props: PageProps<"/[locale]/radio">): Promise<Metadata> {
  const { locale } = await props.params;
  return isUiLocale(locale) ? { title: translatorFor(locale)("radio.title") } : {};
}

export default async function RadioPage(props: PageProps<"/[locale]/radio">) {
  const { locale } = await props.params;
  if (!isUiLocale(locale)) notFound();
  const bookTitles = Object.fromEntries(libraryLanguages().flatMap((language) => listBooks(language).map((book) => [`${language}/${book.id}`, book.title])));
  return <RadioTower bookTitles={bookTitles} />;
}
