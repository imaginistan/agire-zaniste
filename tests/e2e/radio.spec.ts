/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { expect, test, type Page } from "@playwright/test";

async function open(page: Page, url: string) {
  await page.goto(url);
  await page.waitForSelector("html[data-hydrated]");
}

/** Records one short voice into the newest entry of the elders' box (the test browser has a fake microphone). */
async function recordInto(page: Page, name: string) {
  const before = await page.getByLabel("Kaydın adı").count();
  await page.getByRole("button", { name: "Yeni kayıt ekle" }).click();
  await expect(page.getByLabel("Kaydın adı")).toHaveCount(before + 1);
  const entry = page.locator("li").filter({ has: page.getByLabel("Kaydın adı") }).last();
  await entry.getByLabel("Kaydın adı").fill(name);
  await entry.getByLabel("Kaydın adı").blur();
  await entry.getByRole("button", { name: /Kaydet$/ }).click();
  await page.waitForTimeout(700);
  await entry.getByRole("button", { name: /Durdur/ }).click();
  await expect(entry.getByText(/Bu cihaza kaydedildi/)).toBeVisible();
}

test("an empty radio asks for a grown-up's voice instead of pretending", async ({ page }) => {
  await open(page, "/tr/radio");
  await expect(page.locator("[data-radio]")).toHaveAttribute("data-radio", "off");
  await expect(page.getByText(/Radyoda henüz ses yok/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Radyoyu aç" })).toHaveCount(0);
});

test("voices kept in the elders' box play one after another and survive a reload", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium-android", "needs Chromium's fake microphone");
  await open(page, "/tr/radio");
  await recordInto(page, "Dapîr: çîroka rovî");
  await recordInto(page, "Bapîr: lorî");

  await open(page, "/tr/radio");
  await expect(page.locator("[data-radio-programme] button")).toHaveText(["1Dapîr: çîroka rovî", "2Bapîr: lorî"]);

  await page.getByRole("button", { name: "Radyoyu aç" }).click();
  await expect(page.getByText("Şimdi çalıyor: Dapîr: çîroka rovî")).toBeVisible();
  await expect(page.locator("[data-radio]")).toHaveAttribute("data-radio", "playing");
  // The first voice ends by itself and the second follows without a tap.
  await expect(page.getByText("Şimdi çalıyor: Bapîr: lorî")).toBeVisible({ timeout: 15_000 });
  // After the last voice the radio falls silent; it does not loop.
  await expect(page.locator("[data-radio]")).toHaveAttribute("data-radio", "off", { timeout: 15_000 });
});

test("a recording can be removed, and the programme forgets it", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium-android", "needs Chromium's fake microphone");
  await open(page, "/tr/radio");
  await recordInto(page, "Silinecek kayıt");
  await expect(page.getByRole("button", { name: "Radyoyu aç" })).toBeVisible();
  await page.getByRole("button", { name: "Bu kaydı kaldır" }).click();
  await expect(page.getByText(/Radyoda henüz ses yok/)).toBeVisible();
  await open(page, "/tr/radio");
  await expect(page.getByLabel("Kaydın adı")).toHaveCount(0);
});
