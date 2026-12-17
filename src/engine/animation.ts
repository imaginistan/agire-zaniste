/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * The media studio's (Stûdyoya Medyayê) animation model: a scene with a background, characters
 * that move between keyframes, and voice clips placed on the timeline. Pure TypeScript, shared by
 * the editor preview and the WebM export so both show exactly the same film.
 */
import { z } from "zod";

export const BACKGROUNDS = ["meadow", "night", "mountains", "classroom", "sea"] as const;
export type BackgroundId = (typeof BACKGROUNDS)[number];
export const MOVES = ["walk", "jump", "enter", "exit", "spin", "grow"] as const;
export type Move = (typeof MOVES)[number];

export const MIN_DURATION = 2;
export const MAX_DURATION = 60;

const keyframeSchema = z.object({
  t: z.number().min(0).max(MAX_DURATION),
  /** Stage position as a fraction of width/height; a little outside the frame lets characters walk in. */
  x: z.number().min(-0.5).max(1.5),
  y: z.number().min(-0.5).max(1.5),
  scale: z.number().min(0.2).max(4),
  rotate: z.number().min(-720).max(720),
});

export const actorSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  art: z.string().min(1).max(16),
  name: z.string().max(40),
  flip: z.boolean().default(false),
  keyframes: z.array(keyframeSchema).min(1).max(200),
});

export const clipSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  actorId: z.string(),
  start: z.number().min(0).max(MAX_DURATION),
  durationMs: z.number().int().min(0).max(MAX_DURATION * 1000),
  caption: z.string().max(200).default(""),
});

export const sceneSchema = z.object({
  version: z.literal(1),
  id: z.string().regex(/^[a-z0-9-]+$/),
  title: z.string().max(80),
  background: z.enum(BACKGROUNDS),
  duration: z.number().min(MIN_DURATION).max(MAX_DURATION),
  actors: z.array(actorSchema).max(12),
  clips: z.array(clipSchema).max(40),
});

export type Keyframe = z.infer<typeof keyframeSchema>;
export type Actor = z.infer<typeof actorSchema>;
export type VoiceClip = z.infer<typeof clipSchema>;
export type Scene = z.infer<typeof sceneSchema>;
export type Pose = Omit<Keyframe, "t">;

const round = (n: number, digits = 3) => Math.round(n * 10 ** digits) / 10 ** digits;
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

export function newScene(id: string, title = ""): Scene {
  return { version: 1, id, title, background: "meadow", duration: 8, actors: [], clips: [] };
}

/** Ease in and out, so movements start and stop softly like a hand-drawn film. */
function ease(p: number): number {
  return p * p * (3 - 2 * p);
}

/** Where the actor is at time t: between the two surrounding keyframes, held before the first and after the last. */
export function poseAt(actor: Actor, t: number): Pose {
  const frames = actor.keyframes;
  if (t <= frames[0].t) return { x: frames[0].x, y: frames[0].y, scale: frames[0].scale, rotate: frames[0].rotate };
  const last = frames[frames.length - 1];
  if (t >= last.t) return { x: last.x, y: last.y, scale: last.scale, rotate: last.rotate };
  let i = 0;
  while (frames[i + 1].t < t) i++;
  const a = frames[i];
  const b = frames[i + 1];
  const p = ease((t - a.t) / (b.t - a.t || 1));
  return { x: a.x + (b.x - a.x) * p, y: a.y + (b.y - a.y) * p, scale: a.scale + (b.scale - a.scale) * p, rotate: a.rotate + (b.rotate - a.rotate) * p };
}

/** Sets (or replaces, within 50 ms) a keyframe and keeps the list in time order. */
export function setKeyframe(actor: Actor, frame: Keyframe): Actor {
  const f = { t: round(frame.t, 2), x: round(clamp(frame.x, -0.5, 1.5)), y: round(clamp(frame.y, -0.5, 1.5)), scale: round(clamp(frame.scale, 0.2, 4)), rotate: round(frame.rotate, 1) };
  const others = actor.keyframes.filter((k) => Math.abs(k.t - f.t) >= 0.05);
  return { ...actor, keyframes: [...others, f].sort((a, b) => a.t - b.t) };
}

/** Removes the keyframe at t (within 50 ms), never the last one. */
export function removeKeyframe(actor: Actor, t: number): Actor {
  const kept = actor.keyframes.filter((k) => Math.abs(k.t - t) >= 0.05);
  return kept.length === 0 ? actor : { ...actor, keyframes: kept };
}

/** Adds a ready-made movement starting at `start`, from wherever the actor is at that moment. */
export function applyMove(actor: Actor, move: Move, start: number, duration: number): Actor {
  const from = poseAt(actor, start);
  const at = (dt: number, change: Partial<Pose>): Keyframe => ({ t: clamp(start + dt, 0, duration), ...from, ...change });
  let frames: Keyframe[];
  switch (move) {
    case "walk": {
      const dir = actor.flip ? -1 : 1;
      const to = clamp(from.x + 0.45 * dir, -0.2, 1.2);
      frames = [0, 0.4, 0.8, 1.2, 1.6, 2].map((dt, i) => at(dt, { x: from.x + ((to - from.x) * dt) / 2, y: from.y - (i % 2 ? 0.03 : 0) }));
      break;
    }
    case "jump":
      frames = [at(0, {}), at(0.4, { y: from.y - 0.22 }), at(0.8, {})];
      break;
    case "enter":
      frames = [at(0, { x: actor.flip ? 1.2 : -0.2 }), at(1.5, {})];
      break;
    case "exit":
      frames = [at(0, {}), at(1.5, { x: actor.flip ? -0.2 : 1.2 })];
      break;
    case "spin":
      frames = [at(0, {}), at(1, { rotate: from.rotate + 360 })];
      break;
    case "grow":
      frames = [at(0, {}), at(0.5, { scale: from.scale * 1.6 }), at(1, {})];
      break;
  }
  return frames.reduce((a, f) => setKeyframe(a, f), actor);
}

/** Voice clips sounding at time t (for captions in the preview and the film). */
export function activeClips(scene: Scene, t: number): VoiceClip[] {
  return scene.clips.filter((c) => t >= c.start && t < c.start + Math.max(1, c.durationMs / 1000));
}

/** The film is long enough to hold every voice clip. */
export function filmLength(scene: Scene): number {
  const voices = scene.clips.map((c) => c.start + c.durationMs / 1000);
  return round(Math.min(MAX_DURATION, Math.max(scene.duration, ...voices)), 2);
}

/** Front-most actor whose picture covers the point (stage fractions); `size` is the picture size at scale 1. */
export function hitTest(scene: Scene, t: number, x: number, y: number, size: number): Actor | undefined {
  return [...scene.actors].reverse().find((a) => {
    const p = poseAt(a, t);
    const half = (size * p.scale) / 2;
    return Math.abs(x - p.x) <= half && Math.abs(y - p.y) <= half * (16 / 9);
  });
}
