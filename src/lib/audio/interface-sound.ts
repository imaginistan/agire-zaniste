/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * A thin WebAudio player for the interface voices (voices.ts). Phones keep an AudioContext that
 * was made before the first touch suspended for good, which is why the interface used to be
 * silent there. So the context is only made, and resumed, inside a real user gesture
 * (installGestureUnlock), and nothing sounds before that gesture or with the sound switch off.
 */
import { notePlan, type Note, type SoundKind } from "@/lib/audio/voices";

type AudioContextCtor = typeof AudioContext;

let context: AudioContext | null = null;
let enabled = true;
let gestureSeen = false;

function contextClass(): AudioContextCtor | undefined {
  if (typeof window === "undefined") return undefined;
  const w = window as unknown as { AudioContext?: AudioContextCtor; webkitAudioContext?: AudioContextCtor };
  return w.AudioContext ?? w.webkitAudioContext;
}

/** The sound switch stored on the device (Settings and the header). */
export function setInterfaceSoundEnabled(on: boolean): void {
  enabled = on;
}

export function interfaceSoundEnabled(): boolean {
  return enabled;
}

/**
 * Makes or resumes the shared context. Call it only from inside a user gesture; a one-sample
 * silent buffer also opens the output on iPhones, which otherwise stay mute.
 */
export function unlockAudio(): AudioContext | null {
  const Ctor = contextClass();
  if (!Ctor) return null;
  try {
    context ??= new Ctor();
    if (context.state !== "running") void context.resume().catch(() => undefined);
    const silence = context.createBufferSource();
    silence.buffer = context.createBuffer(1, 1, 22_050);
    silence.connect(context.destination);
    silence.start(0);
    return context;
  } catch {
    return null;
  }
}

/** Listens for the first touches and keys of this page; returns a function that stops listening. */
export function installGestureUnlock(): () => void {
  if (typeof window === "undefined") return () => undefined;
  const onGesture = () => {
    gestureSeen = true;
    unlockAudio();
  };
  const events = ["pointerdown", "keydown", "touchend"] as const;
  for (const name of events) window.addEventListener(name, onGesture, { capture: true, passive: true });
  return () => {
    for (const name of events) window.removeEventListener(name, onGesture, { capture: true });
  };
}

/** Context made only after a gesture, for other sounds of the app (the game maker's tones). */
export function gestureContext(): AudioContext | null {
  return gestureSeen ? unlockAudio() : null;
}

function schedule(ctx: AudioContext, plan: readonly Note[]): void {
  const start = ctx.currentTime + 0.01;
  for (const note of plan) {
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = note.wave;
    oscillator.frequency.value = note.frequency;
    gain.gain.setValueAtTime(0.0001, start + note.at);
    gain.gain.exponentialRampToValueAtTime(note.gain, start + note.at + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + note.at + note.length);
    oscillator.connect(gain).connect(ctx.destination);
    oscillator.start(start + note.at);
    oscillator.stop(start + note.at + note.length + 0.05);
  }
}

/** Plays a tap, correct, wrong or complete sound in the school's voice. False when it stayed silent. */
export function playInterfaceSound(kind: SoundKind): boolean {
  if (!enabled || !gestureSeen) return false;
  const ctx = unlockAudio();
  if (!ctx) return false;
  try {
    schedule(ctx, notePlan(kind));
    return true;
  } catch {
    return false;
  }
}

/** Plays an arbitrary plan (used by the game maker's sound action). */
export function playPlan(plan: readonly Note[]): boolean {
  if (!enabled) return false;
  const ctx = gestureContext();
  if (!ctx) return false;
  try {
    schedule(ctx, plan);
    return true;
  } catch {
    return false;
  }
}
