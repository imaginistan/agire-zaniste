/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { lightArtByName } from "@/components/art/light-art";
import { DARK_PALETTE, PAPER_PALETTE, drawKeycap, drawLightArt } from "@/components/art/light/canvas";
import type { PosterWord } from "@/components/poster/poster-words";
import { SIGNATURE_SIZE, lightSignature } from "@/engine/light-signature";
import { LOOM_YARN } from "@/engine/lesson-loom";
import { GROUND_COLOUR, POSTER_HEIGHT, POSTER_WIDTH, inkLetter, itemSize, type Poster } from "@/engine/poster";
import { AppError } from "@/lib/errors";

/** Height of the band under the poster that carries the seal. */
const SEAL_BAND = 120;
const SCALE = 3;

/**
 * Draws a finished poster and its light signature onto a canvas and returns a PNG. It is drawn
 * directly (not by rasterising the SVG) so the page's own fonts are used for every script.
 */
export async function posterToPng(poster: Poster, words: Map<string, PosterWord>, dir: "ltr" | "rtl", digest: string, fontFamily: string): Promise<Blob> {
  await document.fonts?.ready;
  const canvas = document.createElement("canvas");
  canvas.width = POSTER_WIDTH * SCALE;
  canvas.height = (POSTER_HEIGHT + SEAL_BAND) * SCALE;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new AppError("canvasUnsupported", "poster: this browser cannot draw on a canvas");
  ctx.scale(SCALE, SCALE);
  ctx.fillStyle = GROUND_COLOUR[poster.ground];
  ctx.fillRect(0, 0, POSTER_WIDTH, POSTER_HEIGHT);

  for (const item of poster.items) {
    const word = words.get(item.wordId);
    const size = itemSize(item);
    ctx.save();
    ctx.translate(item.x, item.y);
    ctx.rotate((item.rotation * Math.PI) / 180);
    if (item.kind === "picture") {
      const palette = poster.ground === "wool" ? PAPER_PALETTE : DARK_PALETTE;
      if (word?.digit) drawKeycap(ctx, word.digit, 0, 0, size, palette, fontFamily);
      else drawLightArt(ctx, word?.art ? lightArtByName(word.art) : undefined, 0, 0, size, palette);
    } else {
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.direction = dir;
      ctx.font = `800 ${size}px ${fontFamily}`;
      ctx.fillStyle = LOOM_YARN[inkLetter(item.ink, poster.ground)];
      ctx.fillText(word?.text ?? item.wordId, 0, 0);
    }
    ctx.restore();
  }

  ctx.fillStyle = "#060a12";
  ctx.fillRect(0, POSTER_HEIGHT, POSTER_WIDTH, SEAL_BAND);
  const grid = lightSignature(digest);
  const step = (SEAL_BAND - 16) / SIGNATURE_SIZE;
  const x0 = (POSTER_WIDTH - SIGNATURE_SIZE * step) / 2;
  grid.forEach((row, y) =>
    row.forEach((level, x) => {
      const cx = x0 + x * step + step / 2;
      const cy = POSTER_HEIGHT + 8 + y * step + step / 2;
      ctx.save();
      ctx.fillStyle = level === 2 ? DARK_PALETTE.ember : level === 1 ? DARK_PALETTE.signal : "#3A4C7A";
      if (level > 0) {
        ctx.shadowColor = ctx.fillStyle;
        ctx.shadowBlur = step * 0.4;
      }
      ctx.beginPath();
      ctx.arc(cx, cy, step * (level === 0 ? 0.28 : level === 1 ? 0.34 : 0.4), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }),
  );

  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new AppError("pngFailed", "poster: PNG could not be made"))), "image/png"));
}
