/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * The voice of the interface (docs/design/CIRA.md "Sound"): one voice for everyone, synthesised on
 * the device from these note plans (no files, no network). Pure data, so it can be tested; the
 * thin WebAudio player in interface-sound.ts only turns a plan into sound.
 */
export type SoundKind = "tap" | "correct" | "wrong" | "complete";

export interface Voice {
  wave: OscillatorType;
  /** Peak gain, 0…1. */
  gain: number;
  /** Length of one note in seconds. */
  length: number;
  tap: number[];
  correct: number[];
  wrong: number[];
  complete: number[];
}

/**
 * The school's one interface voice (the prototype's middle voice, a soft triangle); "complete"
 * walks up its scale. The interface no longer changes with age, so neither does its sound.
 */
export const VOICE: Voice = { wave: "triangle", gain: 0.18, length: 0.28, tap: [660], correct: [660, 880, 1320], wrong: [300, 250], complete: [440, 494, 554, 659, 740, 880] };

export interface Note {
  frequency: number;
  /** Seconds after the sound starts. */
  at: number;
  length: number;
  wave: OscillatorType;
  gain: number;
}

/**
 * The notes of one interface sound. A tap is a single note; the others are melodies whose notes
 * follow each other a little over half a note apart, so they overlap softly.
 */
export function notePlan(kind: SoundKind): Note[] {
  const voice = VOICE;
  const step = kind === "tap" ? 0 : voice.length * 0.55;
  return voice[kind].map((frequency, i) => ({ frequency, at: i * step, length: voice.length, wave: voice.wave, gain: voice.gain }));
}

/** How long a plan sounds, in seconds (the last note's end). */
export function planLength(plan: readonly Note[]): number {
  return plan.reduce((end, note) => Math.max(end, note.at + note.length), 0);
}
