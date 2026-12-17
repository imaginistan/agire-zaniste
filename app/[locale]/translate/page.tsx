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
import { TranslateApp } from "@/components/translate/translate-app";
import { PageTitle } from "@/components/ui/primitives";
import { getBook, libraryLanguages, listBooks } from "@/content/library";
import type { Book } from "@/content/schema/book.schema";
import { UI_LOCALES, isUiLocale } from "@/i18n/config";
import { translatorFor } from "@/i18n/messages";

export function generateStaticParams() {
  return UI_LOCALES.map((locale) => ({ locale }));
}

export async function generateMetadata(props: PageProps<"/[locale]/translate">): Promise<Metadata> {
  const { locale } = await props.params;
  return { title: isUiLocale(locale) ? translatorFor(locale)("translate.title") : undefined };
}

/**
 * The translator's workbench. The library's books are read here at build time (they are small) so
 * a book can be picked as a source with no network; lessons are read from the school's own files
 * when picked. Everything else happens on the device.
 */
export default async function TranslatePage(props: PageProps<"/[locale]/translate">) {
  const { locale } = await props.params;
  if (!isUiLocale(locale)) notFound();
  const t = translatorFor(locale);
  const books: Book[] = libraryLanguages().flatMap((language) => listBooks(language).flatMap((b) => getBook(language, b.id) ?? []));
  return (
    <div>
      <PageTitle sub={t("translate.subtitle")}>
        <span className="inline-flex items-center gap-3">
          <Icon name="globe" className="h-10 w-10" /> {t("translate.title")}
        </span>
      </PageTitle>
      <TranslateApp books={books} />
    </div>
  );
}
