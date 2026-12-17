/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { expect, test, type Page } from "@playwright/test";

/** Opens a page and waits until the service worker (the wall's watchman) controls it. */
async function open(page: Page, url: string) {
  await page.goto(url);
  await page.waitForSelector("html[data-hydrated]");
  await page.waitForFunction(() => !!navigator.serviceWorker.controller, undefined, { timeout: 30_000 });
}

/** The same server under its other loopback name: a different address as far as the browser is concerned. */
function otherAddress(baseURL: string | undefined): string {
  const url = new URL(baseURL ?? "http://localhost:3000");
  url.hostname = url.hostname === "localhost" ? "127.0.0.1" : "localhost";
  return url.origin;
}

const reach = (page: Page, target: string) =>
  page.evaluate(async (href) => {
    try {
      const response = await fetch(href, { mode: "no-cors" });
      return `${response.type}:${response.status}`;
    } catch {
      return "failed";
    }
  }, `${target}/manifest.webmanifest`);

async function showWall(page: Page) {
  // The worker gathers its counts for a second before writing them down.
  await page.waitForTimeout(1500);
  await open(page, "/tr/settings");
  await page.getByRole("button", { name: "Yeniden bak" }).click();
  return page.locator("section[data-wall-outside]").first();
}

test("on a child's device another address is refused, and the wall shows it", async ({ page, baseURL }) => {
  const outside = otherAddress(baseURL);
  await open(page, "/tr");
  expect(await reach(page, outside)).toMatch(/:403$/);

  const today = await showWall(page);
  await expect(today).toHaveAttribute("data-wall-outside", "0");
  await expect(today.getByText("Bu uygulama okulun kendi adresinden başka hiçbir adresle konuşmadı.")).toBeVisible();
  await expect(today.getByText("Başka adreslere reddedilen bağlantı: 1")).toBeVisible();
  await expect(today.getByText(new URL(outside).host)).toBeVisible();
  await expect(today.getByText("Okulun adresine hiçbir şey gönderilmedi.")).toBeVisible();
  await expect(today.getByText(/Okulun adresinden \d+ kez okundu/)).toBeVisible();
});

test("in teacher mode other addresses are open, and every one is written on the wall", async ({ page, baseURL }) => {
  const outside = otherAddress(baseURL);
  await open(page, "/tr");
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const openDb = indexedDB.open("keyval-store");
        openDb.onupgradeneeded = () => openDb.result.createObjectStore("keyval");
        openDb.onsuccess = () => {
          const tx = openDb.result.transaction("keyval", "readwrite");
          tx.objectStore("keyval").put({ teacherMode: true, contributorName: "", learnerName: "", scripts: {} }, "settings");
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
        };
        openDb.onerror = () => reject(openDb.error);
      }),
  );
  // The worker re-reads the device setting every few seconds.
  await page.waitForTimeout(3500);
  expect(await reach(page, outside)).toBe("opaque:0");

  const today = await showWall(page);
  await expect(today).toHaveAttribute("data-wall-outside", "1");
  await expect(today.getByText("Bu uygulama başka adreslere 1 kez ulaştı.")).toBeVisible();
  await expect(today.getByText(new URL(outside).host)).toBeVisible();
});

test("what is sent to the school's own address is named in plain words", async ({ page }) => {
  await open(page, "/tr");
  await page.evaluate(() => fetch("/api/credentials/sign", { method: "POST", body: "{}", headers: { "content-type": "application/json" } }).then((r) => r.status));

  const today = await showWall(page);
  await expect(today.getByText("Okulun adresine 1 kez gönderildi:")).toBeVisible();
  await expect(today.getByText("Belge imzası (bir parmak izi, asla isim değil)")).toBeVisible();
});
