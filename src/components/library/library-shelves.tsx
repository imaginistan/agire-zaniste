/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import Link from "next/link";
import { RowChev } from "@/components/kok/row-chev";
import type { BookSummary } from "@/content/schema/book.schema";
import type { Language } from "@/content/schema/lesson.schema";
import { getLanguage } from "@/content/registry";
import { EmptyLanguage } from "@/components/ui/empty-language";
import { Picture } from "@/components/ui/primitives";
import { useLearnLanguage } from "@/hooks/use-learn-language";
import type { UiLocale } from "@/i18n/config";
import { useT } from "@/i18n/provider";

export interface Shelf {
  language: Pick<Language, "code" | "name" | "bcp47" | "dir">;
  books: BookSummary[];
}

/**
 * The library's shelves, the shelf of the language this device learns first. When that language
 * has no book yet, the page says so first, honestly, before the other shelves.
 */
export function LibraryShelves({ locale, shelves }: { locale: UiLocale; shelves: Shelf[] }) {
  const t = useT();
  const { language } = useLearnLanguage();
  const ordered = [...shelves].sort((a, b) => Number(b.language.code === language) - Number(a.language.code === language));
  const learned = language ? getLanguage(language) : undefined;
  const missing = learned && !shelves.some((s) => s.language.code === learned.code);
  return (
    <>
      {missing ? <EmptyLanguage language={learned.code} kind="books" /> : null}
      {shelves.length === 0 && !missing ? <p className="text-muted">{t("library.empty")}</p> : null}
      {ordered.map(({ language: shelf, books }) => (
        <section key={shelf.code} aria-labelledby={`shelf-${shelf.code}`} className="space-y-1">
          <h2 id={`shelf-${shelf.code}`} className="kok-sec-h" lang={shelf.bcp47} dir={shelf.dir}>
            {shelf.name}
          </h2>
          <ul className="kok-rows two">
            {books.map((book) => (
              <li key={book.id}>
                <Link href={`/${locale}/library/${book.language}/${book.id}`} className="kok-row" dir={shelf.dir} data-book={book.id}>
                  <span className="kok-row-pic">
                    <Picture emoji={book.cover} className="text-5xl" />
                  </span>
                  <span className="kok-row-t">
                    <span className="kok-row-h" lang={shelf.bcp47}>
                      {book.title}
                    </span>
                    <span className="kok-row-sub" lang={shelf.bcp47}>
                      {book.description}
                    </span>
                    <span className="kok-row-meta" dir="auto">
                      {t(`library.kind.${book.kind}`)} · {t(`level.${book.level}`)} · {t("library.pages", { count: book.pageCount })}
                    </span>
                    {book.needsReview ? <span className="kok-row-note">{t("lessons.needsReview")}</span> : null}
                  </span>
                  <RowChev />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
