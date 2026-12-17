/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * What a learning path can point at, read on the server and handed to the path pages as plain
 * data: every lesson (the generated index), every library book and every film, each with the title
 * and picture the page shows. Films are titled in the interface language, then English, then any.
 */
import { libraryLanguages, listBooks } from "@/content/library";
import { contentIndex } from "@/content/registry";
import { listVideos } from "@/content/tv";
import type { PathCatalogue } from "@/engine/guided-path";

export function pathCatalogue(locale: string): PathCatalogue {
  return {
    lessons: contentIndex.lessons.map((l) => ({ language: l.language, id: l.id, title: l.title })),
    books: libraryLanguages().flatMap((language) => listBooks(language).map((b) => ({ language, id: b.id, title: b.title, cover: b.cover }))),
    videos: listVideos().map((v) => ({
      id: v.id,
      title: v.title[locale] ?? v.title.en ?? Object.values(v.title)[0],
      poster: v.poster,
    })),
  };
}
