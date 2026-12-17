/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * "Save for offline": puts a lesson's page, its JSON and every media file into
 * the Cache API bucket the service worker reads from, and remembers which
 * lessons were saved.
 */
import { get, set } from "idb-keyval";
import { project } from "@config/project";
import type { LessonIndexEntry } from "@/content/schema/lesson.schema";
import { lessonUrl } from "@/content/registry";

export const CONTENT_CACHE = `${project.slug}-content-${project.cacheVersion}`;
const SAVED_KEY = "offline:lessons";

export async function savedLessonKeys(): Promise<Set<string>> {
  return new Set((await get<string[]>(SAVED_KEY)) ?? []);
}

function keyFor(entry: Pick<LessonIndexEntry, "language" | "id">): string {
  return `${entry.language}/${entry.id}`;
}

export function isCacheSupported(): boolean {
  return typeof window !== "undefined" && "caches" in window;
}

/** Same-origin /_next/static files (and the formula stylesheet and fonts) this tab has loaded so far. */
function loadedStaticAssets(): string[] {
  if (typeof performance === "undefined" || !performance.getEntriesByType) return [];
  return performance
    .getEntriesByType("resource")
    .map((e) => new URL(e.name, location.href))
    .filter((u) => u.origin === location.origin && (u.pathname.startsWith("/_next/static/") || u.pathname.startsWith("/fonts/katex/")))
    .map((u) => u.pathname + u.search);
}

/** Puts one page and the scripts and styles it references into the persistent offline cache. */
export async function cachePageWithAssets(pageUrl: string, extra: string[] = []): Promise<void> {
  const cache = await caches.open(CONTENT_CACHE);
  const page = await fetch(pageUrl, { credentials: "same-origin" });
  if (!page.ok) throw new Error(`${pageUrl}: ${page.status}`);
  const html = await page.clone().text();
  await cache.put(pageUrl, page);
  // The page's own scripts and styles must be cached too, or a cold offline load has HTML but no app.
  // Besides those named in the HTML, keep every script chunk this tab has already loaded: browsers
  // fetch some chunks on their own, and a page missing one of them cannot start offline.
  const assets = [...html.matchAll(/(?:src|href)="(\/_next\/static\/[^"]+)"/g)].map((m) => m[1]);
  await Promise.all(
    [...new Set([...extra, ...assets, ...loadedStaticAssets()])].map(async (url) => {
      const response = await fetch(url, { credentials: "same-origin" });
      if (!response.ok) throw new Error(`${url}: ${response.status}`);
      await cache.put(url, response);
    }),
  );
}

/**
 * Keeps the teachers' workshop (Kargeha Mamosteyan) openable without a network: its page and
 * assets go into the same persistent bucket as saved lessons, so they survive service-worker
 * updates. Called when teacher mode is switched on and whenever the workshop opens online.
 */
export async function saveWorkshopOffline(locale: string): Promise<void> {
  if (!isCacheSupported() || !navigator.onLine) return;
  await cachePageWithAssets(`/${locale}/studio`, ["/content/index.json"]);
}

export async function saveLessonOffline(entry: LessonIndexEntry, pageUrl: string): Promise<void> {
  if (!isCacheSupported()) throw new Error("Cache API not supported");
  const cache = await caches.open(CONTENT_CACHE);
  const page = await fetch(pageUrl, { credentials: "same-origin" });
  if (!page.ok) throw new Error(`${pageUrl}: ${page.status}`);
  const html = await page.clone().text();
  await cache.put(pageUrl, page);
  // The page's own scripts and styles must be cached too, or a cold offline load has HTML but no app.
  const assets = [...html.matchAll(/(?:src|href)="(\/_next\/static\/[^"]+)"/g)].map((m) => m[1]);
  const urls = [lessonUrl(entry), ...entry.mediaUrls.filter((u) => u.startsWith("/")), ...new Set([...assets, ...loadedStaticAssets()])];
  await Promise.all(
    urls.map(async (url) => {
      const response = await fetch(url, { credentials: "same-origin" });
      if (!response.ok) throw new Error(`${url}: ${response.status}`);
      await cache.put(url, response);
    }),
  );
  const saved = await savedLessonKeys();
  saved.add(keyFor(entry));
  await set(SAVED_KEY, [...saved]);
}

export async function isLessonSaved(entry: Pick<LessonIndexEntry, "language" | "id">): Promise<boolean> {
  return (await savedLessonKeys()).has(keyFor(entry));
}

/** Saves a library book page (text, pictures and the dictionary all live in the page and its scripts). */
export async function saveBookOffline(pageUrl: string): Promise<void> {
  if (!isCacheSupported()) throw new Error("Cache API not supported");
  await cachePageWithAssets(pageUrl);
}

export async function isPageSaved(pageUrl: string): Promise<boolean> {
  if (!isCacheSupported()) return false;
  const cache = await caches.open(CONTENT_CACHE);
  return !!(await cache.match(pageUrl));
}
