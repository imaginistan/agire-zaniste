/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { expect, type Page } from "@playwright/test";

/**
 * Waits until the service worker keeps every script this page has loaded, so going offline right
 * after is a fair test: the worker takes a moment to store what arrived before it took control.
 */
export async function scriptsKept(page: Page) {
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect
    .poll(
      async () =>
        page.evaluate(async () => {
          const scripts = performance.getEntriesByType("resource").map((e) => e.name).filter((n) => new URL(n).pathname.startsWith("/_next/static/"));
          const kept = await Promise.all(scripts.map(async (n) => !!(await caches.match(n))));
          return kept.every(Boolean);
        }),
      { timeout: 20_000 },
    )
    .toBe(true);
}
