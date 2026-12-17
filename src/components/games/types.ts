/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import type { Card, Language, Lesson } from "@/content/schema/lesson.schema";
import type { GameSession } from "@/engine/session";

/** Every game renderer (vocabulary, story, logic) implements this contract. */
export interface GameRendererProps {
  lesson: Lesson;
  card: Card;
  session: GameSession;
  onAnswer: (optionId: string) => void;
  onNext: () => void;
  onSkip: () => void;
  /** BCP-47 tag for the Web Speech fallback. */
  speechLang?: string;
  /** Writing direction of the content language. */
  dir: "ltr" | "rtl";
  lang: string;
  /** Teacher studio preview: no persistence, compact spacing. */
  previewMode?: boolean;
  /** The learned language (for tap-a-word and its dictionary card). */
  language: Language;
  /** Words open the dictionary card; off while the text is shown in the alternative script. */
  tappable: boolean;
}
