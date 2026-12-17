/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { PosterArt } from "@/components/poster/poster-art";
import { directionOf, posterWordsFor, type PosterWord } from "@/components/poster/poster-words";
import { useI18n } from "@/i18n/provider";
import { listPosters, type SavedPoster } from "@/lib/storage/poster-store";

/** The small exhibit in the workshop (Tezgâh): every poster made on this device, in every language. */
export function PosterExhibit() {
  const { t, locale } = useI18n();
  const [posters, setPosters] = useState<SavedPoster[] | null>(null);
  useEffect(() => {
    void listPosters().then(setPosters);
  }, []);
  const words = useMemo(() => {
    const byLanguage = new Map<string, Map<string, PosterWord>>();
    for (const p of posters ?? []) if (!byLanguage.has(p.poster.language)) byLanguage.set(p.poster.language, posterWordsFor(p.poster.language));
    return byLanguage;
  }, [posters]);

  if (!posters) return null;
  return (
    <section aria-labelledby="poster-exhibit">
      <h2 id="poster-exhibit" className="text-xl font-extrabold font-display">
        {t("poster.exhibit")}
      </h2>
      {posters.length === 0 ? (
        <p className="mt-1 text-muted">{t("poster.exhibitEmpty")}</p>
      ) : (
        <ul className="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-4" data-poster-exhibit>
          {posters.map((p) => (
            <li key={p.id}>
              <Link href={`/${locale}/poster/${p.poster.language}#p-${p.id}`} className="block overflow-hidden rounded-card border border-border">
                <PosterArt poster={p.poster} words={words.get(p.poster.language)!} dir={directionOf(p.poster.language)} className="h-auto w-full" label={t("poster.open")} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
