/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import { TONE_HEX, TONE_HEX_PAPER, type ArtDef, type Tone } from "@/components/art/light/types";

/** Draws light art on a canvas (media studio, physics lab, poster PNG), where CSS variables do not reach. */
export type Palette = Record<Tone, string>;
export const DARK_PALETTE: Palette = TONE_HEX;
export const PAPER_PALETTE: Palette = TONE_HEX_PAPER;

const MISSING_RING = "M94 60A34 34 0 1 0 26 60A34 34 0 1 0 94 60z";

/** One picture, centred on (cx, cy), `size` wide. The drawing is scaled from its 120 × 120 box. */
export function drawLightArt(ctx: CanvasRenderingContext2D, def: ArtDef | undefined, cx: number, cy: number, size: number, palette: Palette = DARK_PALETTE) {
  ctx.save();
  ctx.translate(cx - size / 2, cy - size / 2);
  ctx.scale(size / 120, size / 120);
  ctx.lineWidth = 5;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  if (!def) {
    ctx.strokeStyle = palette.signal;
    ctx.setLineDash([2, 12]);
    ctx.stroke(new Path2D(MISSING_RING));
    ctx.setLineDash([]);
    ctx.strokeStyle = palette.sun;
    ctx.stroke(new Path2D("M60 60v.1"));
  } else {
    for (const part of def.parts) {
      ctx.strokeStyle = def.literal ?? palette[part.tone];
      ctx.setLineDash(part.dash ? part.dash.split(/\s+/).map(Number) : []);
      ctx.stroke(new Path2D(part.d));
    }
    ctx.setLineDash([]);
  }
  ctx.restore();
}

/** A number keycap: a ring and the digit (already written in the right numerals). */
export function drawKeycap(ctx: CanvasRenderingContext2D, shown: string, cx: number, cy: number, size: number, palette: Palette = DARK_PALETTE, fontFamily = "system-ui, sans-serif") {
  ctx.save();
  ctx.translate(cx - size / 2, cy - size / 2);
  ctx.scale(size / 120, size / 120);
  ctx.lineWidth = 5;
  ctx.strokeStyle = palette.ember;
  ctx.stroke(new Path2D("M106 60A46 46 0 1 0 14 60A46 46 0 1 0 106 60z"));
  ctx.fillStyle = palette.text;
  ctx.font = `800 ${shown.length > 1 ? 46 : 62}px ${fontFamily}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(shown, 60, 62);
  ctx.restore();
}
