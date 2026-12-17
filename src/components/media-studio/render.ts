/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Draws one frame of a media-studio scene on a 2D canvas: background, characters in light art
 * (the neutral medallion where no picture exists) and captions of the voice clips sounding now. The same
 * function draws the editor preview and every frame of the exported film.
 */
import { lightArtFor } from "@/components/art/light-art";
import { DARK_PALETTE, PAPER_PALETTE, drawKeycap, drawLightArt, type Palette } from "@/components/art/light/canvas";
import { keycapOf } from "@/components/art/light/keycap-of";
import { activeClips, poseAt, type BackgroundId, type Scene } from "@/engine/animation";

/** Picture size at scale 1, as a fraction of the stage width. */
export const ACTOR_SIZE = 0.16;

const SETS: Record<BackgroundId, { sky: [string, string]; ground: string; horizon: number; props: { art: string; x: number; y: number; s: number }[] }> = {
  meadow: { sky: ["#7cc6ff", "#d9f1ff"], ground: "#4f7326", horizon: 0.72, props: [{ art: "🌞", x: 0.86, y: 0.16, s: 0.1 }, { art: "🌳", x: 0.1, y: 0.62, s: 0.16 }, { art: "🌸", x: 0.3, y: 0.8, s: 0.05 }] },
  night: { sky: ["#0b1020", "#1f3a68"], ground: "#1d2a1a", horizon: 0.74, props: [{ art: "🌙", x: 0.82, y: 0.16, s: 0.1 }, { art: "⭐", x: 0.2, y: 0.14, s: 0.04 }, { art: "⭐", x: 0.5, y: 0.22, s: 0.03 }, { art: "🏠", x: 0.12, y: 0.62, s: 0.16 }] },
  mountains: { sky: ["#9fd3ff", "#f3e6cc"], ground: "#86a83a", horizon: 0.75, props: [{ art: "⛰️", x: 0.25, y: 0.55, s: 0.3 }, { art: "🏔️", x: 0.72, y: 0.52, s: 0.34 }, { art: "☁️", x: 0.5, y: 0.15, s: 0.1 }] },
  classroom: { sky: ["#f3e6cc", "#e3d2b0"], ground: "#9a6b43", horizon: 0.78, props: [{ art: "📖", x: 0.12, y: 0.3, s: 0.08 }, { art: "✏️", x: 0.22, y: 0.3, s: 0.06 }, { art: "💡", x: 0.5, y: 0.1, s: 0.06 }] },
  sea: { sky: ["#7cc6ff", "#e6f6ff"], ground: "#4a74b0", horizon: 0.66, props: [{ art: "🌞", x: 0.15, y: 0.15, s: 0.1 }, { art: "🌊", x: 0.7, y: 0.75, s: 0.14 }, { art: "🐟", x: 0.4, y: 0.85, s: 0.06 }] },
};

/** A sky this light needs the paper colours for pictures to show. */
function isLight(hex: string): boolean {
  const n = parseInt(hex.slice(1), 16);
  return 0.2126 * (n >> 16) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255) > 150;
}

/**
 * Draws one picture (an emoji key) as light art, centred on (cx, cy). A key without a picture
 * shows the neutral medallion, never the emoji.
 */
export function drawArt(ctx: CanvasRenderingContext2D, art: string, cx: number, cy: number, size: number, rotate = 0, flip = false, palette: Palette = DARK_PALETTE) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((rotate * Math.PI) / 180);
  if (flip) ctx.scale(-1, 1);
  const digit = keycapOf(art);
  if (digit !== null) drawKeycap(ctx, digit, 0, 0, size, palette);
  else drawLightArt(ctx, lightArtFor(art), 0, 0, size, palette);
  ctx.restore();
}

function caption(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, w: number, h: number) {
  const fontSize = Math.round(h * 0.055);
  ctx.font = `bold ${fontSize}px "Nunito", system-ui, sans-serif`;
  const width = Math.min(w * 0.6, ctx.measureText(text).width + fontSize);
  const left = Math.min(w - width - 8, Math.max(8, x - width / 2));
  const top = Math.max(8, y - fontSize * 2.2);
  ctx.fillStyle = "rgba(255,250,240,0.95)";
  ctx.beginPath();
  ctx.roundRect(left, top, width, fontSize * 1.6, fontSize * 0.5);
  ctx.fill();
  ctx.fillStyle = "#0b1020";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, left + width / 2, top + fontSize * 0.8, width - fontSize * 0.5);
}

export function drawScene(ctx: CanvasRenderingContext2D, scene: Scene, t: number, w: number, h: number, selectedId?: string | null) {
  const set = SETS[scene.background];
  const sky = ctx.createLinearGradient(0, 0, 0, h * set.horizon);
  sky.addColorStop(0, set.sky[0]);
  sky.addColorStop(1, set.sky[1]);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = set.ground;
  ctx.fillRect(0, h * set.horizon, w, h * (1 - set.horizon));
  // A kilim band along the horizon.
  for (let x = 0; x < w; x += w / 40) {
    ctx.fillStyle = Math.round(x / (w / 40)) % 2 ? "#a8281f" : "#d99a14";
    ctx.fillRect(x, h * set.horizon - h * 0.012, w / 80, h * 0.012);
  }
  const palette = isLight(set.sky[1]) ? PAPER_PALETTE : DARK_PALETTE;
  for (const p of set.props) drawArt(ctx, p.art, p.x * w, p.y * h, p.s * w, 0, false, palette);

  for (const actor of scene.actors) {
    const pose = poseAt(actor, t);
    const size = ACTOR_SIZE * w * pose.scale;
    drawArt(ctx, actor.art, pose.x * w, pose.y * h, size, pose.rotate, actor.flip, palette);
    if (actor.id === selectedId) {
      ctx.strokeStyle = "#3dffa0";
      ctx.lineWidth = Math.max(2, w * 0.004);
      ctx.setLineDash([w * 0.01, w * 0.008]);
      ctx.strokeRect(pose.x * w - size / 2, pose.y * h - size / 2, size, size);
      ctx.setLineDash([]);
    }
  }
  for (const clip of activeClips(scene, t)) {
    const actor = scene.actors.find((a) => a.id === clip.actorId);
    if (!actor || !clip.caption) continue;
    const pose = poseAt(actor, t);
    caption(ctx, clip.caption, pose.x * w, pose.y * h - (ACTOR_SIZE * w * pose.scale) / 2, w, h);
  }
}
