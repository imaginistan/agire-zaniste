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
import { getLanguage } from "@/content/registry";
import { WordGarden } from "@/components/garden/word-garden";
import { Picture } from "@/components/ui/primitives";
import { useLearnLanguage } from "@/hooks/use-learn-language";
import { useLocale, useT } from "@/i18n/provider";
import { LEXICON_LANGUAGES, lexicon } from "@/lib/lexicon/lexicon";

const SUN = lexicon.concepts.find((c) => c.id === "sun");

/**
 * /garden without a language: the garden of the language this device is learning. Before the
 * child has chosen one it asks, with a picture and a word on each choice, instead of assuming
 * that the interface language is the language to learn.
 */
export function GardenHome() {
  const t = useT();
  const locale = useLocale();
  const { ready, language } = useLearnLanguage();
  if (!ready) return <p className="text-muted" aria-busy="true">{t("garden.title")}</p>;
  if (language && LEXICON_LANGUAGES.includes(language)) return <WordGarden language={language} />;
  return (
    <div className="mx-auto max-w-md" data-garden="choose">
      <h1 className="text-3xl font-display">{t("garden.title")}</h1>
      <p className="mt-1 text-muted">{t("home.chooseLanguage")}</p>
      <ul className="kok-rows mt-3">
        {LEXICON_LANGUAGES.map((code) => {
          const l = getLanguage(code);
          return (
            <li key={code}>
              <Link href={`/${locale}/garden/${code}`} className="kok-row" data-garden-language={code}>
                <span className="kok-row-pic">{SUN?.words[code] ? <Picture emoji={SUN.emoji} className="text-4xl" /> : null}</span>
                <span className="kok-row-t">
                  <span className="kok-row-h" lang={l?.bcp47 ?? code} dir={l?.dir ?? "auto"}>
                    {l?.name ?? code}
                  </span>
                  {SUN?.words[code] ? (
                    <span className="kok-row-sub" lang={l?.bcp47 ?? code} dir={l?.dir ?? "auto"}>
                      {SUN.words[code]}
                    </span>
                  ) : null}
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
