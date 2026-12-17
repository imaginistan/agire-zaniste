/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import Link from "next/link";
import { Icon } from "@/components/art/icon";
import { LEXICON_LANGUAGES } from "@/lib/lexicon/lexicon";
import { useLocale, useT } from "@/i18n/provider";

/**
 * The honest empty state for a learned language that has no lessons, books or track lessons yet:
 * it says so in the interface language and shows how a teacher can add some, and points to the
 * word garden, which works from the offline lexicon for every learnable language.
 */
export function EmptyLanguage({ language, kind }: { language: string; kind: "lessons" | "books" | "track" }) {
  const t = useT();
  const locale = useLocale();
  const garden = LEXICON_LANGUAGES.includes(language);
  return (
    <section data-empty-language={kind} className="space-y-3 rounded-card border border-dashed border-border bg-surface p-5">
      <p className="flex items-center gap-2 text-xl font-bold">
        <Icon name="leaf" className="h-8 w-8 shrink-0" />
        {kind === "lessons" ? t("empty.lessons") : kind === "books" ? t("library.empty") : t("ai.noLesson")}
      </p>
      <p className="text-muted">{kind === "lessons" ? t("empty.howto") : t("empty.askTeacher")}</p>
      <div className="flex flex-wrap gap-3">
        {kind === "lessons" ? (
          <Link href={`/${locale}/studio`} className="cira-btn inline-flex min-h-12 items-center rounded-card px-4 py-2 font-bold [--btn-neon:var(--ember)]">
            {t("empty.openWorkshop")}
          </Link>
        ) : null}
        {garden ? (
          <Link href={`/${locale}/garden/${language}`} className="cira-btn inline-flex min-h-12 items-center gap-2 rounded-card px-4 py-2 font-bold [--btn-neon:var(--signal)]">
            <Icon name="flower" className="h-6 w-6" /> {t("empty.garden")}
          </Link>
        ) : null}
      </div>
    </section>
  );
}
