/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * The sky behind every screen (docs/design/CIRA.md "The sky"), as pure data. Everything here is
 * a function of the screen size, a seed and the time, so the same moment always looks the same:
 * a still frame is simply the frame at t = 0, and a paused sky resumes where it stopped.
 * src/components/sky/paint-sky.ts draws what this describes; it never carries meaning.
 */

/** Formulas drifting upward: the signs of science, not of one people or one craft. */
export const FORMULAS = [
  "E = mc²",
  "a² + b² = c²",
  "F = m · a",
  "e^(iπ) + 1 = 0",
  "π ≈ 3,14159",
  "sin²θ + cos²θ = 1",
  "Δx · Δp ≥ ħ/2",
  "∑ 1/n² = π²/6",
  "∫ f(x) dx",
  "H₂O",
  "A–T · G–C",
  "c = 299 792 458 m/s",
  "x = (−b ± √Δ) / 2a",
  "PV = nRT",
  "1 + 1 = 2",
  "△ = ½ · a · h",
] as const;

/** Design "A · Alacakaranlık" of the prototype: the colours of the twilight sky. */
export const SKY_PALETTE = {
  ground: ["#1B2748", "#141C33"],
  beams: ["255,154,82", "125,220,255"],
  planets: ["#FF9A52", "#7DDCFF", "#FFD25A"],
  atom: "#7DDCFF",
  core: "#FF9A52",
  helix: ["#5BF0B0", "#7DDCFF"],
  rung: "#B4C2DD",
  hex: "#FFD25A",
  text: "#CFE9FF",
  star: "#EEF3FF",
} as const;

export interface SkyStar {
  x: number;
  y: number;
  size: number;
  phase: number;
}

export interface SkyFormula {
  text: string;
  x: number;
  /** Starting height; the formula rises from here and wraps below the screen. */
  y: number;
  /** Rise speed in pixels per second. */
  speed: number;
  alpha: number;
  size: number;
}

export interface SkyScene {
  width: number;
  height: number;
  stars: SkyStar[];
  formulas: SkyFormula[];
}

/** A small deterministic generator (mulberry32), so a scene can be rebuilt exactly. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** About one star per 5200 px² (the prototype's density), a formula per 120 px of width. */
export function createSkyScene(width: number, height: number, seed = 1): SkyScene {
  const w = Math.max(1, Math.round(width));
  const h = Math.max(1, Math.round(height));
  const random = seededRandom(seed);
  const stars = Array.from({ length: Math.round((w * h) / 5200) }, () => ({
    x: random() * w,
    y: random() * h,
    size: random() * 1.4 + 0.3,
    phase: random() * 6,
  }));
  const formulas = Array.from({ length: Math.max(8, Math.round(w / 120)) }, (_, i) => ({
    text: FORMULAS[i % FORMULAS.length],
    x: random() * w,
    y: random() * h,
    speed: 6 + random() * 10,
    alpha: 0.16 + random() * 0.2,
    size: 13 + random() * 9,
  }));
  return { width: w, height: h, stars, formulas };
}

/** Where a formula is at time t (seconds): it rises and wraps 20 px past each edge. */
export function formulaY(formula: SkyFormula, height: number, t: number): number {
  const span = height + 40;
  const travelled = formula.speed * t;
  const y = (((formula.y + 20 - travelled) % span) + span) % span;
  return y - 20;
}

/** Twinkle of a star at time t: between 0 and 0.7 opacity. */
export function starAlpha(star: SkyStar, t: number): number {
  return 0.35 + 0.35 * Math.sin(t * 0.8 + star.phase);
}

/** Cheap phones first: never paint more than 1.5 device pixels per CSS pixel. */
export const MAX_DPR = 1.5;
export function capDevicePixelRatio(dpr: number | undefined): number {
  if (!dpr || !Number.isFinite(dpr) || dpr <= 0) return 1;
  return Math.min(dpr, MAX_DPR);
}

/** About 30 frames a second is plenty for a background. */
export const FRAME_MS = 1000 / 30;
export function shouldPaint(now: number, last: number): boolean {
  return last === 0 || now - last >= FRAME_MS - 1;
}

export type SkyMode = "animate" | "still";

/** One still frame when the person asks for less motion or for less data; otherwise it moves. */
export function skyMode(options: { reducedMotion: boolean; saveData: boolean }): SkyMode {
  return options.reducedMotion || options.saveData ? "still" : "animate";
}
