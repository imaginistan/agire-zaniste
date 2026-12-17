/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import { plainText } from "@/engine/formula";
import { notePlan, type SoundKind } from "@/lib/audio/voices";
import { playPlan } from "@/lib/audio/interface-sound";

/**
 * Plays the word of a card: its recording (audioUrl, then audioData), otherwise a voice of the
 * device, but only one that speaks exactly this language. A word is never read by a voice of
 * another language and never replaced by a beep pretending to be the word: with neither a
 * recording nor a matching voice the result is "none" and the listen control says so and
 * invites a recording (docs/design/CIRA.md "Sound").
 */
export type AudioSource = "url" | "data" | "speech" | "none";

export interface Playable {
  audioUrl?: string | null;
  audioData?: string | null;
  /** Text to speak when no recording exists. */
  text?: string;
}

interface PlayerOptions {
  /** BCP-47 tag used to pick a speech voice, e.g. "kmr". */
  speechLang?: string;
}

const objectUrls = new Map<string, string>();

/**
 * Some browsers never fire "end" events (Firefox can stay silent with speech synthesis; a stalled
 * download never ends; AudioContext.resume() can wait forever without a user gesture). A child's
 * tap must always finish, so every wait is capped.
 */
export function settleWithin<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => resolve(fallback), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

/** Generous upper bound for speaking `text` slowly, in milliseconds. */
export function speechBudgetMs(text: string): number {
  return Math.min(20_000, 2_000 + text.length * 120);
}

function dataUriToObjectUrl(dataUri: string): string {
  const cached = objectUrls.get(dataUri);
  if (cached) return cached;
  const [meta, base64] = dataUri.split(",", 2);
  const mime = meta.slice("data:".length).split(";")[0] || "audio/webm";
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  const url = URL.createObjectURL(new Blob([bytes], { type: mime }));
  objectUrls.set(dataUri, url);
  return url;
}

function playUrl(url: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const audio = new Audio(url);
    let watchdog: ReturnType<typeof setTimeout> | undefined;
    const finish = () => {
      clearTimeout(watchdog);
      resolve();
    };
    audio.onended = finish;
    audio.onerror = () => {
      clearTimeout(watchdog);
      reject(new Error(`cannot play ${url}`));
    };
    audio
      .play()
      .then(() => {
        const seconds = Number.isFinite(audio.duration) ? audio.duration : 60;
        watchdog = setTimeout(finish, seconds * 1000 + 1_500);
      })
      .catch(reject);
  });
}

/** The primary language subtag of a BCP 47 tag, lower-cased ("ku-Latn-TR" → "ku"). */
export function primarySubtag(tag: string): string {
  return tag.trim().toLowerCase().split(/[-_]/)[0] ?? "";
}

/** True only when a voice's language is exactly the lesson's language (same primary subtag). */
export function voiceSpeaks(voiceLang: string, lang: string): boolean {
  const wanted = primarySubtag(lang);
  return wanted !== "" && primarySubtag(voiceLang) === wanted;
}

export function hasVoiceFor(lang: string): boolean {
  if (typeof speechSynthesis === "undefined") return false;
  return speechSynthesis.getVoices().some((v) => voiceSpeaks(v.lang, lang));
}

/** Whether a listen control has anything true to play for this item on this device. */
export function canPlay(item: Playable, speechLang?: string): boolean {
  return !!(item.audioUrl || item.audioData || (item.text && speechLang && hasVoiceFor(speechLang)));
}

function speak(text: string, lang: string): Promise<void> {
  return new Promise((resolve) => {
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang;
    const voice = speechSynthesis.getVoices().find((v) => voiceSpeaks(v.lang, lang));
    if (voice) utterance.voice = voice;
    utterance.rate = 0.85;
    utterance.onend = () => resolve();
    utterance.onerror = () => resolve();
    speechSynthesis.cancel();
    speechSynthesis.speak(utterance);
    setTimeout(resolve, speechBudgetMs(text));
  });
}

/**
 * A short interface sound in the school's voice, for the game maker's "sound" action. It obeys the
 * sound switch and stays silent until the person has touched the page.
 */
export async function playTone(kind: "tap" | "correct" | "wrong" = "tap"): Promise<void> {
  const sound: SoundKind = kind;
  playPlan(notePlan(sound));
}

export async function playCardAudio(item: Playable, options: PlayerOptions = {}): Promise<AudioSource> {
  if (item.audioUrl) {
    try {
      await playUrl(item.audioUrl);
      return "url";
    } catch {
      /* fall through */
    }
  }
  if (item.audioData) {
    try {
      await playUrl(dataUriToObjectUrl(item.audioData));
      return "data";
    } catch {
      /* fall through */
    }
  }
  if (item.text && options.speechLang && hasVoiceFor(options.speechLang)) {
    // A formula is read as its TeX source (a voice cannot say typesetting); \$ is a dollar sign.
    await speak(plainText(item.text), options.speechLang);
    return "speech";
  }
  return "none";
}

/** Warms the browser cache so the first tap is instant. */
export function preloadAudio(items: Playable[]): void {
  if (typeof window === "undefined") return;
  for (const item of items) {
    if (item.audioUrl) {
      const audio = new Audio();
      audio.preload = "auto";
      audio.src = item.audioUrl;
    } else if (item.audioData) {
      dataUriToObjectUrl(item.audioData);
    }
  }
}

export function releaseAudio(): void {
  for (const url of objectUrls.values()) URL.revokeObjectURL(url);
  objectUrls.clear();
}
