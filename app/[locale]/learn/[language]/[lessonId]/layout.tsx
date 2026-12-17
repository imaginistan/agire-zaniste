/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import type { ReactNode } from "react";
import { getLanguage } from "@/content/registry";

/**
 * The lesson area follows the direction of the CONTENT language: Sorani, Arabic or Persian lessons lay
 * out right-to-left even inside a left-to-right interface (globals.css).
 */
export default async function LessonAreaLayout(props: { children: ReactNode; params: Promise<{ language: string; lessonId: string }> }) {
  const { language } = await props.params;
  const dir = getLanguage(language)?.dir ?? "ltr";
  return (
    <div data-content-dir={dir} dir={dir} className="min-h-full">
      {props.children}
    </div>
  );
}
