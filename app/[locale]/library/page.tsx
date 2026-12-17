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
import { getLanguage } from "@/content/registry";
import { libraryLanguages, listBooks } from "@/content/library";
import { Icon } from "@/components/art/icon";
import { PageTitle } from "@/components/ui/primitives";
import { LibraryShelves, type Shelf } from "@/components/library/library-shelves";
import { UI_LOCALES, isUiLocale } from "@/i18n/config";
import { creditsAdvertised, workbenchAdvertised } from "@/i18n/advertised";
import { translatorFor } from "@/i18n/messages";

export function generateStaticParams() {
  return UI_LOCALES.map((locale) => ({ locale }));
}

export async function generateMetadata(props: PageProps<"/[locale]/library">): Promise<Metadata> {
  const { locale } = await props.params;
  return { title: isUiLocale(locale) ? translatorFor(locale)("library.title") : undefined };
}

/** The living library: every book, grouped by its language, the learned language's shelf first. */
export default async function LibraryPage(props: PageProps<"/[locale]/library">) {
  const { locale } = await props.params;
  if (!isUiLocale(locale)) notFound();
  const t = translatorFor(locale);
  const shelves: Shelf[] = libraryLanguages()
    .map((code) => ({ language: getLanguage(code), books: listBooks(code) }))
    .filter((s) => s.language && s.books.length > 0)
    .map(({ language, books }) => ({ language: { code: language!.code, name: language!.name, bcp47: language!.bcp47, dir: language!.dir }, books }));

  return (
    <div className="space-y-8">
      <PageTitle sub={t("library.subtitle")}>
        <span className="inline-flex items-center gap-3">
          <Icon name="book" className="h-10 w-10" /> {t("library.title")}
        </span>
      </PageTitle>
      <LibraryShelves locale={locale} shelves={shelves} />
      {workbenchAdvertised(locale) ? (
        <Link href={`/${locale}/translate`} className="inline-flex items-center gap-2 font-bold underline" data-translate-link>
          <Icon name="globe" size={20} /> {t("translate.openHint")}
        </Link>
      ) : null}
      {creditsAdvertised(locale) ? (
        <footer className="border-t border-line pt-4 text-sm">
          <Link href={`/${locale}/credits`} className="underline" data-credits-link>
            {t("credits.link")}
          </Link>
        </footer>
      ) : null}
    </div>
  );
}
