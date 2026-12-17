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
import { languages, listLessons } from "@/content/registry";
import { INK } from "@/engine/kok/ink";
import { UI_LOCALES, isUiLocale } from "@/i18n/config";
import { translatorFor } from "@/i18n/messages";

export function generateStaticParams() {
  return UI_LOCALES.map((locale) => ({ locale }));
}

export async function generateMetadata(props: PageProps<"/[locale]/learn">): Promise<Metadata> {
  const { locale } = await props.params;
  return isUiLocale(locale) ? { title: translatorFor(locale)("lessons.title") } : {};
}

/**
 * The lessons place before a language is chosen: every language of the school, each leading to its one
 * list of lessons. Choosing one is remembered on this device, so the Learn gate opens it next time.
 */
export default async function LearnPage(props: PageProps<"/[locale]/learn">) {
  const { locale } = await props.params;
  if (!isUiLocale(locale)) notFound();
  const t = translatorFor(locale);
  return (
    <div className="kok kok-learn" data-v="ogren">
      <header className="sec-head" data-v="ogren">
        {/* Drawn by the ink engine from numbers only. */}
        <span style={{ display: "contents" }} dangerouslySetInnerHTML={{ __html: INK.twig("ogren") }} />
        <div className="sh-t">
          <p className="eyebrow">{t("lessons.title")}</p>
          <h1>{t("learn.choose")}</h1>
        </div>
      </header>
      <ul className="gate-list">
        {languages.map((language) => (
          <li key={language.code} data-learn-language={language.code}>
            <Link href={`/${locale}/learn/${language.code}`}>
              <span style={{ display: "contents" }} dangerouslySetInnerHTML={{ __html: INK.glyph("ogren", { fill: true, cls: "row-g" }) }} />
              <span className="gl-t">
                <b lang={language.bcp47} dir={language.dir}>
                  {language.name}
                </b>
                <span>{t("lessons.count", { count: listLessons(language.code).length })}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
