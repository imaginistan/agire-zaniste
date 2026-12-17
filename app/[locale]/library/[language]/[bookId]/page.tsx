/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getLanguage } from "@/content/registry";
import { getBook, libraryLanguages, listBooks } from "@/content/library";
import { BookReader } from "@/components/library/book-reader";
import { UI_LOCALES, isUiLocale } from "@/i18n/config";
import { provenanceOf } from "@/content/schema/provenance.schema";

export function generateStaticParams() {
  return UI_LOCALES.flatMap((locale) =>
    libraryLanguages().flatMap((language) => listBooks(language).map((book) => ({ locale, language, bookId: book.id }))),
  );
}

export async function generateMetadata(props: PageProps<"/[locale]/library/[language]/[bookId]">): Promise<Metadata> {
  const { language, bookId } = await props.params;
  return { title: getBook(language, bookId)?.title ?? bookId };
}

export default async function BookPage(props: PageProps<"/[locale]/library/[language]/[bookId]">) {
  const { locale, language: code, bookId } = await props.params;
  if (!isUiLocale(locale)) notFound();
  const language = getLanguage(code);
  const book = language ? getBook(code, bookId) : null;
  if (!language || !book) notFound();
  // The record is resolved at build time, so the credits are part of the static page and read offline.
  return <BookReader book={book} language={language} backHref={`/${locale}/library`} pageUrl={`/${locale}/library/${code}/${bookId}`} credits={provenanceOf(book)} />;
}
