/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { AppError } from "@/lib/errors";

/**
 * Thin wrapper around MediaRecorder: picks a supported compressed mime type,
 * records mono at a low bit rate, exposes a live level meter and converts the
 * result to a base64 data URI for the lesson draft.
 */
export const MAX_RECORDING_MS = 10_000;

const CANDIDATE_TYPES = ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus", "audio/webm"];

export function pickMimeType(): string | undefined {
  if (typeof MediaRecorder === "undefined") return undefined;
  return CANDIDATE_TYPES.find((t) => MediaRecorder.isTypeSupported(t));
}

export function isRecordingSupported(): boolean {
  return typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== "undefined";
}

export function extensionFor(mimeType: string): string {
  if (mimeType.startsWith("audio/mp4")) return "m4a";
  if (mimeType.startsWith("audio/ogg")) return "ogg";
  return "webm";
}

export interface Recording {
  blob: Blob;
  mimeType: string;
  durationMs: number;
  dataUri: string;
}

export async function blobToDataUri(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

export function dataUriToBlob(dataUri: string): Blob {
  const [meta, base64] = dataUri.split(",", 2);
  const mime = meta.slice("data:".length).split(";")[0];
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  return new Blob([bytes], { type: mime });
}

export interface RecorderHandle {
  stop: () => Promise<Recording>;
  /** 0..1 input level, updated continuously. */
  level: () => number;
}

/** Starts recording from the microphone; stops itself after `maxMs` (10 s for a lesson card by default). */
export async function startRecording(onAutoStop?: () => void, maxMs: number = MAX_RECORDING_MS): Promise<RecorderHandle> {
  const mimeType = pickMimeType();
  if (!mimeType) throw new AppError("recorderUnsupported", "MediaRecorder is not supported in this browser");
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true },
  });
  const recorder = new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 32_000 });
  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };

  const context = new AudioContext();
  const analyser = context.createAnalyser();
  analyser.fftSize = 256;
  context.createMediaStreamSource(stream).connect(analyser);
  const buffer = new Uint8Array(analyser.frequencyBinCount);
  const level = () => {
    analyser.getByteTimeDomainData(buffer);
    let sum = 0;
    for (const v of buffer) sum += (v - 128) ** 2;
    return Math.min(1, Math.sqrt(sum / buffer.length) / 40);
  };

  const startedAt = Date.now();
  recorder.start();
  const timer = window.setTimeout(() => {
    if (recorder.state === "recording") onAutoStop?.();
  }, maxMs);

  const stop = (): Promise<Recording> =>
    new Promise((resolve, reject) => {
      window.clearTimeout(timer);
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        await context.close().catch(() => undefined);
        const blob = new Blob(chunks, { type: mimeType });
        try {
          resolve({ blob, mimeType, durationMs: Date.now() - startedAt, dataUri: await blobToDataUri(blob) });
        } catch (error) {
          reject(error);
        }
      };
      if (recorder.state !== "inactive") recorder.stop();
      else recorder.onstop?.(new Event("stop"));
    });

  return { stop, level };
}
