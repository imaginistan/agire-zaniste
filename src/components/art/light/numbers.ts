/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import { rect } from "@/components/art/light/shapes";
import { P, type ArtDef } from "@/components/art/light/types";

/**
 * Colours. The colour itself is the meaning in a colour lesson (red, blue, …), so these are the
 * one documented exception to "colours only through tokens": a plain drop or square stroked in
 * the literal colour (`literal`). Black and white get a text-coloured glow so they stay visible
 * on the dark sky. Number keycaps (0–9, 10) are drawn by `KeycapDigit`, not listed here.
 */
const DROP = "M60 14C60 14 28 52 28 74C28 92 42 104 60 104C78 104 92 92 92 74C92 52 60 14 60 14z";

const INNER_DROP = "M44 76C44 84 50 91 58 93";

const colour = (name: string, emoji: string, literal: string, glow?: ArtDef["glow"], d = DROP, inner = INNER_DROP): ArtDef => ({
  name,
  emoji: [emoji],
  literal,
  ...(glow ? { glow } : {}),
  parts: [P("text", d), P("text", inner)],
});

export const COLOUR_PICTURE_NAMES = ["red", "green", "blue", "yellow", "black", "white", "orange", "purple", "brown", "brown square", "black square"] as const;

export const NUMBERS: ArtDef[] = [
  colour("red", "🔴", "#FF4B4B"),
  colour("green", "🟢", "#3FD16A"),
  colour("blue", "🔵", "#3C8DFF"),
  colour("yellow", "🟡", "#FFD600"),
  colour("black", "⚫", "#0A0D14", "text"),
  colour("white", "⚪", "#FFFFFF"),
  colour("orange", "🟠", "#FF8F00"),
  colour("purple", "🟣", "#A55BFF"),
  colour("brown", "🟤", "#B06E3C"),
  colour("brown square", "🟫", "#B06E3C", undefined, rect(22, 22, 76, 76, 12), rect(42, 42, 36, 36, 6)),
  colour("black square", "⬛", "#0A0D14", "text", rect(22, 22, 76, 76, 12), rect(42, 42, 36, 36, 6)),
];
