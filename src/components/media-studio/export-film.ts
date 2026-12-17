/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Records a scene as a film in the browser: frames are drawn on a canvas in real time, voice clips
 * are mixed with Web Audio at their places on the timeline, and MediaRecorder writes WebM (VP9 or
 * VP8 with Opus). Browsers that cannot write WebM (older Safari) produce MP4 instead; the caller
 * names the file from the returned type. Nothing leaves the device.
 */
import { filmLength, type Scene } from "@/engine/animation";
import { drawScene } from "@/components/media-studio/render";
import { AppError } from "@/lib/errors";

const VIDEO_TYPES = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm", "video/mp4;codecs=avc1,mp4a", "video/mp4"];

export function pickFilmType(): string | undefined {
  if (typeof MediaRecorder === "undefined") return undefined;
  return VIDEO_TYPES.find((t) => MediaRecorder.isTypeSupported(t));
}

export function canExportFilm(): boolean {
  return typeof document !== "undefined" && typeof HTMLCanvasElement.prototype.captureStream === "function" && !!pickFilmType();
}

export async function exportFilm(
  scene: Scene,
  voices: Map<string, Blob>,
  onProgress: (fraction: number) => void,
  size: { width: number; height: number } = { width: 960, height: 540 },
): Promise<{ blob: Blob; type: string }> {
  const type = pickFilmType();
  if (!type) throw new AppError("videoUnsupported", "This browser cannot record video");
  const canvas = document.createElement("canvas");
  canvas.width = size.width;
  canvas.height = size.height;
  const ctx = canvas.getContext("2d")!;
  const length = filmLength(scene);

  const audio = new AudioContext();
  await audio.resume().catch(() => undefined);
  const destination = audio.createMediaStreamDestination();
  const buffers = new Map<string, AudioBuffer>();
  for (const clip of scene.clips) {
    const blob = voices.get(clip.id);
    if (!blob) continue;
    try {
      buffers.set(clip.id, await audio.decodeAudioData(await blob.arrayBuffer()));
    } catch {
      // A clip the browser cannot decode is left silent rather than failing the whole film.
    }
  }

  const stream = new MediaStream([...canvas.captureStream(30).getVideoTracks(), ...destination.stream.getAudioTracks()]);
  const recorder = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 2_000_000, audioBitsPerSecond: 64_000 });
  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };
  const done = new Promise<Blob>((resolve) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: type.split(";")[0] }));
  });

  drawScene(ctx, scene, 0, size.width, size.height);
  recorder.start(250);
  const startAudio = audio.currentTime + 0.05;
  for (const clip of scene.clips) {
    const buffer = buffers.get(clip.id);
    if (!buffer) continue;
    const source = audio.createBufferSource();
    source.buffer = buffer;
    source.connect(destination);
    source.start(startAudio + clip.start);
  }
  const started = performance.now();

  await new Promise<void>((resolve) => {
    const frame = () => {
      const t = (performance.now() - started) / 1000;
      drawScene(ctx, scene, Math.min(t, length), size.width, size.height);
      onProgress(Math.min(1, t / length));
      if (t >= length) resolve();
      else requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });
  recorder.stop();
  const blob = await done;
  stream.getTracks().forEach((track) => track.stop());
  await audio.close().catch(() => undefined);
  return { blob, type };
}
