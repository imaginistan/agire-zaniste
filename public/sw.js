/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/*
 * Service worker (hand-written, no build step so it stays readable).
 *
 * Cache buckets:
 *   shell-<v>    app shell + offline page, precached on install
 *   static-<v>   /_next/static (hashed, cache-first)
 *   pages-<v>    HTML navigations, network-first with cache fallback
 *   content-<v>  /content/** + /_next/image: stale-while-revalidate; also the
 *                bucket "Save for offline" writes into from the page
 */
const VERSION = "v5";
const SHELL = `shell-${VERSION}`;
const STATIC = `static-${VERSION}`;
const PAGES = `pages-${VERSION}`;
// Must match CONTENT_CACHE in src/lib/storage/offline-store.ts (project.cacheVersion). Saved lessons survive SW updates.
const CONTENT_SUFFIX = "-content-v1";
const OFFLINE_URL = "/offline";
const PRECACHE = [OFFLINE_URL, "/manifest.webmanifest", "/icons/icon-192.png", "/icons/icon-512.png", "/fonts/vazirmatn-arabic.woff2", "/fonts/nunito-latin.woff2", "/fonts/nunito-latin-ext.woff2", "/fonts/jetbrains-mono-latin.woff2"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(SHELL)
      .then((cache) => cache.addAll(PRECACHE))
      .catch(() => undefined),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => !k.endsWith(VERSION) && !k.endsWith(CONTENT_SUFFIX))
          .filter((k) => k.startsWith("shell-") || k.startsWith("static-") || k.startsWith("pages-") || k.includes("-content-"))
          .map((k) => caches.delete(k)),
      ),
    ),
  );
  self.clients.claim();
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting();
  // The first visit loads its scripts before this worker controls the page, so they never pass
  // through the fetch handler. The page names them once the worker is ready; keeping them here
  // lets that page start again with no network (Safari does not fall back to its HTTP cache).
  if (event.data && event.data.type === "KEEP_STATIC" && Array.isArray(event.data.urls)) {
    const urls = event.data.urls
      .map((u) => {
        try {
          return new URL(u, self.location.origin);
        } catch {
          return null;
        }
      })
      .filter((u) => u && u.origin === self.location.origin && (u.pathname.startsWith("/_next/static/") || u.pathname.startsWith("/fonts/katex/")))
      .slice(0, 300);
    // The formula stylesheet and fonts (/fonts/katex/) are kept in the same bucket the fetch
    // handler below reads for /fonts/, so a page with a formula also opens offline.
    event.waitUntil(
      Promise.all([caches.open(STATIC), contentCache()]).then(([staticCache, fontCache]) =>
        Promise.all(
          urls.map(async (u) => {
            const cache = u.pathname.startsWith("/fonts/") ? fontCache : staticCache;
            if (await cache.match(u.href)) return;
            const response = await fetch(u.href).catch(() => null);
            if (response && response.ok) await cache.put(u.href, response);
          }),
        ),
      ),
    );
  }
});

async function contentCache() {
  const keys = await caches.keys();
  const name = keys.find((k) => k.endsWith(CONTENT_SUFFIX));
  return caches.open(name || `app${CONTENT_SUFFIX}`);
}

async function fromAnyCache(request) {
  const direct = await caches.match(request, { ignoreSearch: false });
  if (direct) return direct;
  const url = new URL(request.url);
  return caches.match(url.pathname);
}

/**
 * A page for a navigation: from any bucket ("Save for offline" keeps pages in the content
 * bucket), but only an HTML answer, so a media file can never stand in for a page.
 */
async function pageFromCache(request) {
  const hit = await fromAnyCache(request);
  return hit && (hit.headers.get("content-type") || "").includes("text/html") ? hit : undefined;
}

/*
 * The transparent wall (docs/DECISIONS.md #52).
 *
 * Every request this worker sees is counted on the device, by day, in the same IndexedDB store
 * the app uses (idb-keyval's "keyval-store"), under "wall:YYYY-MM-DD": how often the school's own
 * address was read, what was sent to it (by path), which other addresses were reached, and which
 * were refused. The counts never leave the device; Settings shows them to the family.
 *
 * Requests to other addresses are refused unless this device is in teacher mode (the teacher's
 * own AI, model downloads) or the page is /verify (a diploma's issuer key). A child's device
 * therefore talks to the school's address only. Limits: the worker does not see requests made
 * before it controls the page, after a forced reload, or over WebSocket/WebRTC.
 */
const WALL_DB = "keyval-store";
const WALL_STORE = "keyval";
let wallPending = null;
let wallFlushing = null;
let wallDoor = { at: 0, open: false };

function wallKey() {
  const d = new Date();
  const two = (n) => String(n).padStart(2, "0");
  return `wall:${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}

function wallDb() {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(WALL_DB);
    open.onupgradeneeded = () => open.result.createObjectStore(WALL_STORE);
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
  });
}

async function wallFlush() {
  const add = wallPending;
  wallPending = null;
  if (!add) return;
  const db = await wallDb();
  try {
    await new Promise((resolve, reject) => {
      const tx = db.transaction(WALL_STORE, "readwrite");
      const store = tx.objectStore(WALL_STORE);
      const key = wallKey();
      const read = store.get(key);
      read.onsuccess = () => {
        const old = read.result && typeof read.result === "object" ? read.result : {};
        const day = { v: 1, read: (Number(old.read) || 0) + add.read, sent: { ...(old.sent || {}) }, outside: { ...(old.outside || {}) }, blocked: { ...(old.blocked || {}) } };
        for (const kind of ["sent", "outside", "blocked"]) {
          for (const name of Object.keys(add[kind])) day[kind][name] = (Number(day[kind][name]) || 0) + add[kind][name];
        }
        store.put(day, key);
      };
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

/** Counts one request; writes are gathered for a moment so a page load costs one small write. */
function wallAdd(kind, name) {
  if (!wallPending) wallPending = { read: 0, sent: {}, outside: {}, blocked: {} };
  if (kind === "read") wallPending.read += 1;
  else wallPending[kind][name] = (wallPending[kind][name] || 0) + 1;
  if (!wallFlushing) {
    wallFlushing = new Promise((resolve) => setTimeout(resolve, 1000))
      .then(wallFlush)
      .catch(() => undefined)
      .finally(() => {
        wallFlushing = null;
      });
  }
  return wallFlushing;
}

async function wallDoorOpen(event) {
  try {
    const client = event.clientId ? await self.clients.get(event.clientId) : null;
    if (client && new URL(client.url).pathname === "/verify") return true;
  } catch {
    // No client to ask: fall through to the device setting.
  }
  if (Date.now() - wallDoor.at > 3000) {
    let open = false;
    try {
      const db = await wallDb();
      const settings = await new Promise((resolve) => {
        const request = db.transaction(WALL_STORE, "readonly").objectStore(WALL_STORE).get("settings");
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => resolve(undefined);
      });
      db.close();
      open = !!(settings && settings.teacherMode);
    } catch {
      open = false;
    }
    wallDoor = { at: Date.now(), open };
  }
  return wallDoor.open;
}

async function wallGate(event, request, url) {
  if (await wallDoorOpen(event)) {
    event.waitUntil(wallAdd("outside", url.host));
    return fetch(request);
  }
  event.waitUntil(wallAdd("blocked", url.host));
  return new Response(null, { status: 403, statusText: "Blocked by the transparent wall" });
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) {
    if (url.protocol === "http:" || url.protocol === "https:") event.respondWith(wallGate(event, request, url));
    return;
  }
  event.waitUntil(request.method === "GET" ? wallAdd("read") : wallAdd("sent", url.pathname));
  if (request.method !== "GET") return;
  if (url.pathname.startsWith("/api/")) return;
  // Media from a received Agir package exist only on this device (src/lib/agir/lessons.ts), so
  // they are answered from the cache, range requests included (a whole file is a valid answer).
  if (url.pathname.startsWith("/content/agir/")) {
    event.respondWith(
      contentCache()
        .then((cache) => cache.match(url.pathname))
        .then((hit) => hit || new Response(null, { status: 404 })),
    );
    return;
  }
  // Media seeking asks for byte ranges; let the network (or a blob URL of a saved video) answer them.
  if (request.headers.has("range")) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          // Only real pages are kept: no errors, no private-test redirects to /unlock.
          if (response.ok && !response.redirected) {
            const copy = response.clone();
            caches.open(PAGES).then((cache) => cache.put(request, copy)).catch(() => undefined);
          }
          return response;
        })
        .catch(async () => (await pageFromCache(request)) || (await caches.match(OFFLINE_URL)) || Response.error()),
    );
    return;
  }

  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((response) => {
            const copy = response.clone();
            caches.open(STATIC).then((cache) => cache.put(request, copy)).catch(() => undefined);
            return response;
          }),
      ),
    );
    return;
  }

  if (url.pathname.startsWith("/content/") || url.pathname.startsWith("/_next/image") || url.pathname.startsWith("/icons/") || url.pathname.startsWith("/fonts/")) {
    event.respondWith(
      (async () => {
        const cache = await contentCache();
        const cached = await cache.match(request);
        const network = fetch(request)
          .then((response) => {
            if (response.ok) cache.put(request, response.clone()).catch(() => undefined);
            return response;
          })
          .catch(() => undefined);
        return cached || (await network) || (await fromAnyCache(request)) || Response.error();
      })(),
    );
    return;
  }

  // Everything else (RSC payloads, manifest, etc.): network first, cache fallback.
  event.respondWith(
    fetch(request)
      .then((response) => {
        // The issuer profile is kept so /verify can check this school's diplomas offline.
        if (response.ok && (url.pathname.startsWith("/_next/") || url.searchParams.has("_rsc") || url.pathname === "/.well-known/issuer.json")) {
          const copy = response.clone();
          caches.open(PAGES).then((cache) => cache.put(request, copy)).catch(() => undefined);
        }
        return response;
      })
      .catch(async () => (await fromAnyCache(request)) || Response.error()),
  );
});
