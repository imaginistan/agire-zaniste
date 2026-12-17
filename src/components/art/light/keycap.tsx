/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

"use client";

import { useLocale } from "@/i18n/provider";
import { LOCALE_META } from "@/i18n/config";
import { formatDigits } from "@/i18n/script/transliterate";
import { KeycapShapes } from "@/components/art/light/keycap-shapes";

/**
 * Number keycaps (0️⃣ … 9️⃣, 🔟) are the one light picture that carries a glyph: the digit, written
 * in the interface font and in the numerals of the interface language, inside a light ring.
 */
const KEYCAP = /^([0-9])️?⃣$/u;

/** The number a keycap emoji stands for ("5️⃣" → "5", "🔟" → "10"), or null for any other emoji. */
export function keycapOf(emoji: string): string | null {
  if (emoji.replace(/️/gu, "") === "🔟") return "10";
  return KEYCAP.exec(emoji)?.[1] ?? null;
}

export function KeycapDigit({ digit, className, label }: { digit: string; className?: string; label?: string }) {
  const locale = useLocale();
  const shown = formatDigits(digit, LOCALE_META[locale].numerals);
  return (
    <svg
      viewBox="0 0 120 120"
      className={className}
      fill="none"
      strokeWidth={5}
      strokeLinecap="round"
      strokeLinejoin="round"
      role="img"
      aria-label={label || shown}
      data-art={`digit-${digit}`}
      style={{ filter: "drop-shadow(0 0 6px var(--ember, #FF9A52))" }}
    >
      <KeycapShapes shown={shown} />
    </svg>
  );
}
