/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { expect, test, type Page } from "@playwright/test";

/** The shell: tiers by age, the Kök ground, the sound switch and the honest listen control. */

async function open(page: Page, url: string) {
  await page.goto(url);
  await page.waitForSelector("html[data-hydrated]");
}

/** Writes a value into the app's IndexedDB store (idb-keyval's default database). */
async function putDevice(page: Page, key: string, value: unknown) {
  await page.evaluate(
    ([k, v]) =>
      new Promise<void>((resolve, reject) => {
        const request = indexedDB.open("keyval-store");
        request.onupgradeneeded = () => request.result.createObjectStore("keyval");
        request.onsuccess = () => {
          const tx = request.result.transaction("keyval", "readwrite");
          tx.objectStore("keyval").put(v, k as string);
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
        };
        request.onerror = () => reject(request.error);
      }),
    [key, value] as const,
  );
}

test("one interface for everyone: no tier, and the old lesson addresses lead to the one list", async ({ page }) => {
  for (const folder of ["3-6", "7-10", "11-15"]) {
    await open(page, `/tr/learn/ku-kurmanji/${folder}`);
    await expect(page).toHaveURL(/\/tr\/learn\/ku-kurmanji$/);
    await expect(page.locator("[data-language-lessons=ku-kurmanji]")).toBeVisible();
  }
  for (const url of ["/tr", "/tr/library", "/tr/academy", "/tr/learn/ku-kurmanji/reng"]) {
    await open(page, url);
    await expect(page.locator("[data-tier], [data-tier-shell], [data-nav-tier]")).toHaveCount(0);
    expect(await page.locator("html").getAttribute("data-tier")).toBeNull();
  }
});

test("an old lesson address, with the age folder in it, lands on the lesson at its new address", async ({ page }) => {
  await open(page, "/tr/learn/ku-kurmanji/3-6/reng?from=bookmark");
  await expect(page).toHaveURL(/\/tr\/learn\/ku-kurmanji\/reng\?from=bookmark$/);
  await expect(page.getByRole("heading", { level: 1, name: "Reng" })).toBeVisible();
  // The folder was only ever a name for a step: a folder that does not hold the lesson lands on it too.
  await open(page, "/tr/learn/ku-kurmanji/11-15/reng");
  await expect(page).toHaveURL(/\/tr\/learn\/ku-kurmanji\/reng$/);
  // The lesson's file moved with it; the old file address leads to the new one.
  const moved = await page.request.get("/content/lessons/ku-kurmanji/3-6/reng.json");
  expect(moved.status()).toBe(200);
  expect(((await moved.json()) as { id: string }).id).toBe("reng");
});

test("progress kept before levels is brought forward on the device, once, and loses nothing", async ({ page }) => {
  await open(page, "/tr");
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const request = indexedDB.open("keyval-store");
        request.onupgradeneeded = () => request.result.createObjectStore("keyval");
        request.onsuccess = () => {
          const tx = request.result.transaction("keyval", "readwrite");
          const store = tx.objectStore("keyval");
          store.delete("migrated:levels-v1");
          store.put({ lessonId: "seva-sor", language: "ku-kurmanji", ageGroup: "7-10", stars: 2, bestScore: 20, maxScore: 30, attempts: 3, completedAt: "2026-11-01T10:00:00.000Z" }, "progress:ku-kurmanji:seva-sor");
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
        };
        request.onerror = () => reject(request.error);
      }),
  );
  await open(page, "/tr/learn/ku-kurmanji");
  const read = () =>
    page.evaluate(
      () =>
        new Promise<{ record: Record<string, unknown>; flag: unknown }>((resolve, reject) => {
          const request = indexedDB.open("keyval-store");
          request.onsuccess = () => {
            const store = request.result.transaction("keyval", "readonly").objectStore("keyval");
            const record = store.get("progress:ku-kurmanji:seva-sor");
            const flag = store.get("migrated:levels-v1");
            record.onerror = () => reject(record.error);
            flag.onsuccess = () => resolve({ record: record.result, flag: flag.result });
          };
          request.onerror = () => reject(request.error);
        }),
    );
  await expect.poll(async () => (await read()).flag).toBe(true);
  const { record } = await read();
  expect(record).toMatchObject({ lessonId: "seva-sor", level: 2, stars: 2, bestScore: 20, maxScore: 30, attempts: 3, completedAt: "2026-11-01T10:00:00.000Z" });
  expect("ageGroup" in record).toBe(false);
  await expect(page.locator("[data-lessons-done]")).toHaveAttribute("data-lessons-done", "1");
});

test("a language's lessons are one list grouped by subject, the folder only a quiet level number", async ({ page }) => {
  await open(page, "/tr/learn/ku-kurmanji");
  const list = page.locator("[data-language-lessons=ku-kurmanji]");
  await expect(list.getByRole("heading", { level: 1 })).toHaveText("Kurmancî");
  // Lessons of all three folders stand in the same list.
  for (const level of ["1", "2", "3"]) await expect(list.locator(`li[data-level="${level}"]`).first()).toBeVisible();
  await expect(list.locator("section[data-subject=language] h2")).toHaveText("Dil");
  await expect(list.locator("li[data-lesson-id=reng] [data-level-label]")).toHaveText("Seviye 1");
  // No age and no age name anywhere on the page.
  const text = await page.locator("main").innerText();
  expect(text).not.toMatch(/yaş|Kıvılcım|Işığın yolu|Atölye|\b3–6\b|\b7–10\b|\b11–15\b/);
});

test("progress stored on the device shows in the one list", async ({ page }) => {
  await open(page, "/tr/learn/ku-kurmanji");
  const done = page.locator("[data-lessons-done]");
  await expect(done).toHaveAttribute("data-lessons-done", "0");
  await putDevice(page, "progress:ku-kurmanji:seva-sor", {
    lessonId: "seva-sor",
    language: "ku-kurmanji",
    ageGroup: "7-10",
    stars: 3,
    bestScore: 30,
    maxScore: 30,
    attempts: 1,
    completedAt: new Date().toISOString(),
  });
  await open(page, "/tr/learn/ku-kurmanji");
  await expect(done).toHaveAttribute("data-lessons-done", "1");
  await expect(page.locator("li[data-lesson-id=seva-sor]").getByRole("img", { name: "3/3" })).toBeVisible();
});

test("the sound switch is stored on the device", async ({ page }) => {
  await open(page, "/tr/settings");
  const row = page.getByRole("switch", { name: /Ses/ });
  await expect(row).toBeChecked();
  await row.click();
  await expect(row).not.toBeChecked();
  await expect(page.locator("html")).toHaveAttribute("data-sound", "off");
  await open(page, "/tr/settings");
  await expect(page.locator("html")).toHaveAttribute("data-sound", "off");
  await expect(row).not.toBeChecked();
  await row.click();
  await expect(row).toBeChecked();
  await expect(page.locator("html")).toHaveAttribute("data-sound", "on");
});

test("a word with no recording and no voice of its language says so and invites a recording", async ({ page }) => {
  // The device has voices, but none speaks Kurmanji: none of them may read the word.
  await page.addInitScript(() => {
    const voices = [{ lang: "tr-TR", name: "Türkçe", default: true, localService: true, voiceURI: "tr" }];
    // Not every engine ships speech synthesis (WebKit on Linux has none): give the page a whole one.
    const synth = { getVoices: () => voices, speak() {}, cancel() {}, addEventListener() {}, removeEventListener() {}, speaking: false, pending: false, paused: false };
    Object.defineProperty(window, "speechSynthesis", { value: synth, configurable: true });
  });
  await open(page, "/tr/learn/ku-kurmanji/reng");
  const none = page.locator("[data-audio=none]").first();
  await expect(none).toBeVisible();
  await expect(none.getByRole("img", { name: "Henüz kayıt yok" })).toBeVisible();
  await expect(none.locator("[data-record-invite]")).toHaveAttribute("href", "/tr/studio");
  await expect(page.locator("[data-audio=ready]")).toHaveCount(0);
});

test("a voice of exactly the lesson's language may read the word", async ({ page }) => {
  await page.addInitScript(() => {
    const voices = [{ lang: "fa-IR", name: "فارسی", default: true, localService: true, voiceURI: "fa" }];
    // Not every engine ships speech synthesis (WebKit on Linux has none): give the page a whole one.
    const synth = { getVoices: () => voices, speak() {}, cancel() {}, addEventListener() {}, removeEventListener() {}, speaking: false, pending: false, paused: false };
    Object.defineProperty(window, "speechSynthesis", { value: synth, configurable: true });
  });
  await open(page, "/fa/learn/fa/adad");
  await expect(page.locator("[data-audio=ready]").first()).toBeVisible();
});

test("the page ground follows the device: light paper by day, deep night by dark", async ({ page }) => {
  const ground = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  const luminance = (rgb: string) => {
    const [r, g, b] = rgb.match(/\d+/g)!.map(Number);
    return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  };
  await page.emulateMedia({ colorScheme: "light" });
  await open(page, "/tr");
  expect(luminance(await ground())).toBeGreaterThan(0.85);
  await page.emulateMedia({ colorScheme: "dark" });
  expect(luminance(await ground())).toBeLessThan(0.2);
  // No full-screen canvas sits behind the pages any more.
  await expect(page.locator("canvas[data-sky]")).toHaveCount(0);
});
