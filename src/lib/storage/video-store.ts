/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Agirê TV downloads: the picture file, every narration track and subtitle (the sources this
 * device can play) and the watch page go into the persistent content cache. Playback of a saved
 * video always uses these local copies through blob URLs, so it works with no network and does
 * not depend on the service worker answering byte-range requests.
 */
import { del, get, set } from "idb-keyval";
import { offlineUrls, type Video } from "@/content/schema/video.schema";
import { CONTENT_CACHE, cachePageWithAssets, isCacheSupported } from "@/lib/storage/offline-store";

export interface SavedVideo {
  id: string;
  urls: string[];
  bytes: number;
  savedAt: string;
}

const key = (id: string) => `offline:video:${id}`;

export async function savedVideo(id: string): Promise<SavedVideo | undefined> {
  return get<SavedVideo>(key(id));
}

async function fetchWithProgress(url: string, onBytes: (n: number) => void): Promise<Response> {
  const response = await fetch(url, { mode: url.startsWith("/") ? "same-origin" : "cors", credentials: "omit", referrerPolicy: "no-referrer" });
  if (!response.ok || !response.body) throw new Error(`${url}: ${response.status}`);
  const reader = response.body.getReader();
  const chunks: BlobPart[] = [];
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    onBytes(value.byteLength);
  }
  const type = response.headers.get("content-type") ?? "application/octet-stream";
  const blob = new Blob(chunks, { type });
  return new Response(blob, { headers: { "content-type": type, "content-length": String(blob.size) } });
}

/** Downloads everything the video needs; `onProgress` receives 0…1. Returns the stored record. */
export async function downloadVideo(
  video: Video,
  pageUrl: string,
  canPlay: (type: string) => string,
  onProgress: (fraction: number) => void,
): Promise<SavedVideo> {
  if (!isCacheSupported()) throw new Error("Cache API not supported");
  const urls = [...new Set(offlineUrls(video, canPlay))];
  const cache = await caches.open(CONTENT_CACHE);
  // Sizes first, so the progress bar is honest; unknown sizes count as 1 MB.
  const sizes = await Promise.all(
    urls.map(async (url) => {
      try {
        const head = await fetch(url, { method: "HEAD", mode: url.startsWith("/") ? "same-origin" : "cors", credentials: "omit", referrerPolicy: "no-referrer" });
        return Number(head.headers.get("content-length")) || 1_000_000;
      } catch {
        return 1_000_000;
      }
    }),
  );
  const total = sizes.reduce((a, b) => a + b, 0);
  let done = 0;
  let bytes = 0;
  for (const url of urls) {
    const response = await fetchWithProgress(url, (n) => {
      done += n;
      onProgress(Math.min(0.99, done / total));
    });
    bytes += Number(response.headers.get("content-length")) || 0;
    await cache.put(url, response);
  }
  await cachePageWithAssets(pageUrl);
  const record: SavedVideo = { id: video.id, urls, bytes, savedAt: new Date().toISOString() };
  await set(key(video.id), record);
  onProgress(1);
  return record;
}

export async function removeVideo(id: string): Promise<void> {
  const record = await savedVideo(id);
  if (!record || !isCacheSupported()) return;
  const cache = await caches.open(CONTENT_CACHE);
  await Promise.all(record.urls.map((url) => cache.delete(url)));
  await del(key(id));
}

/** Blob URLs for the stored files of a saved video (url → blob:…); missing files are left out. */
export async function localMediaUrls(record: SavedVideo): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  if (!isCacheSupported()) return out;
  const cache = await caches.open(CONTENT_CACHE);
  for (const url of record.urls) {
    const hit = await cache.match(url);
    if (hit) out.set(url, URL.createObjectURL(await hit.blob()));
  }
  return out;
}
