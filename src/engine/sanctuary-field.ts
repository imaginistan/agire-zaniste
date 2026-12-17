/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * The living background of the sanctuary (docs/design/SIGINAK.md), as pure, seeded logic:
 * columns of falling kilim glyphs (5×5 loom knots) whose speed follows a slow noise field,
 * and fibre threads that carry pulses of light. The app background is now the Çira sky
 * (src/engine/sky.ts); the glyphs remain for the lesson loom and the seals.
 */

/** Kilim motifs reduced to 5×5 knots: stepped diamond, eye, hook, cross, running water, comb. */
export const GLYPHS: readonly string[][] = [
  ["..#..", ".#.#.", "#...#", ".#.#.", "..#.."],
  ["..#..", ".###.", "##.##", ".###.", "..#.."],
  ["###..", "#....", "#.###", "#...#", "..###"],
  ["..#..", "..#..", "#####", "..#..", "..#.."],
  ["#...#", ".#.#.", "..#..", ".#.#.", "#...#"],
  ["#.#.#", "#.#.#", "#####", "..#..", "..#.."],
  ["##.##", "#...#", "..#..", "#...#", "##.##"],
];

export interface FieldParams {
  seed: number;
  /** Width of a glyph cell in CSS pixels. */
  cell: number;
  /** Chance (0–1) that a newly spawned glyph ignites ember-orange: "a word remembered". */
  ignite: number;
  /** Number of fibre threads. */
  threads: number;
}

export const DEFAULT_FIELD: FieldParams = { seed: 1923, cell: 22, ignite: 0.035, threads: 5 };

/** mulberry32: small, fast, deterministic. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Smooth 1-D value noise in [0, 1], enough for drifting column speeds. */
export function noise1(x: number, seed: number): number {
  const i = Math.floor(x);
  const f = x - i;
  const h = (n: number) => rng((n * 374761393 + seed * 668265263) >>> 0)();
  const u = f * f * (3 - 2 * f);
  return h(i) * (1 - u) + h(i + 1) * u;
}

export interface Drop {
  column: number;
  y: number;
  glyph: number;
  ember: boolean;
  /** 0–1, how bright the glyph is; the trail behind fades. */
  life: number;
}

export interface Thread {
  /** Control points of a gentle curve across the screen, in 0–1 units. */
  points: [number, number][];
  /** Position of the light pulse along the thread, 0–1. */
  pulse: number;
  speed: number;
  ember: boolean;
}

export interface FieldState {
  width: number;
  height: number;
  columns: number;
  drops: Drop[];
  threads: Thread[];
  time: number;
  random: () => number;
}

export function createField(width: number, height: number, params: FieldParams = DEFAULT_FIELD): FieldState {
  const random = rng(params.seed);
  const columns = Math.max(1, Math.floor(width / params.cell));
  const drops: Drop[] = [];
  for (let c = 0; c < columns; c++) {
    // Not every column speaks: about a third carry a voice at any time.
    if (random() < 0.34) drops.push({ column: c, y: random() * height, glyph: Math.floor(random() * GLYPHS.length), ember: random() < params.ignite, life: 1 });
  }
  const threads: Thread[] = Array.from({ length: params.threads }, (_, i) => {
    const y0 = (i + 0.5) / params.threads;
    return {
      points: [0, 0.25, 0.5, 0.75, 1].map((x) => [x, Math.min(0.95, Math.max(0.05, y0 + (random() - 0.5) * 0.25))] as [number, number]),
      pulse: random(),
      speed: 0.02 + random() * 0.03,
      ember: i % 3 === 1,
    };
  });
  return { width, height, columns, drops, threads, time: 0, random };
}

/** Advances the field by dt seconds. Mutates and returns the state (it runs every frame). */
export function stepField(state: FieldState, dt: number, params: FieldParams = DEFAULT_FIELD): FieldState {
  state.time += dt;
  for (const drop of state.drops) {
    const speed = 18 + 46 * noise1(drop.column * 0.37 + state.time * 0.08, params.seed);
    drop.y += speed * dt;
    if (drop.y > state.height + params.cell * 6) {
      drop.y = -params.cell * (1 + state.random() * 8);
      drop.glyph = Math.floor(state.random() * GLYPHS.length);
      drop.ember = state.random() < params.ignite;
    }
  }
  for (const thread of state.threads) thread.pulse = (thread.pulse + thread.speed * dt) % 1;
  return state;
}

/** Catmull-Rom point on a thread at t in [0, 1], in 0–1 units. */
export function threadPoint(thread: Thread, t: number): [number, number] {
  const pts = thread.points;
  const seg = Math.min(pts.length - 2, Math.floor(t * (pts.length - 1)));
  const local = t * (pts.length - 1) - seg;
  const p0 = pts[Math.max(0, seg - 1)];
  const p1 = pts[seg];
  const p2 = pts[seg + 1];
  const p3 = pts[Math.min(pts.length - 1, seg + 2)];
  const cr = (a: number, b: number, c: number, d: number) =>
    0.5 * (2 * b + (-a + c) * local + (2 * a - 5 * b + 4 * c - d) * local * local + (-a + 3 * b - 3 * c + d) * local * local * local);
  return [cr(p0[0], p1[0], p2[0], p3[0]), cr(p0[1], p1[1], p2[1], p3[1])];
}
