/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

const KEYCAP = /^([0-9])️?⃣$/u;

/** The number a keycap emoji stands for ("5️⃣" gives "5", "🔟" gives "10"), or null for any other emoji. */
export function keycapOf(emoji: string): string | null {
  if (emoji.replace(/️/gu, "") === "🔟") return "10";
  return KEYCAP.exec(emoji)?.[1] ?? null;
}
