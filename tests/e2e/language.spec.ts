/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { expect, test } from "@playwright/test";

test.describe("an Arabic browser", () => {
  test.use({ locale: "ar" });
  test("the locale-less pages are Arabic, right-to-left and titled in Arabic", async ({ page }) => {
    await page.goto("/offline");
    await expect(page.getByRole("heading", { level: 1, name: "أنت غير متصل" })).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("lang", "ar");
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await expect(page).toHaveTitle(/أنت غير متصل/);
  });
});

test("a missing page is shown in the language of the address, never in Next.js English", async ({ page }) => {
  const response = await page.goto("/ku-sorani/this-page-does-not-exist");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1, name: "ئەم پەڕەیە نەدۆزرایەوە" })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.getByText("This page could not be found")).toHaveCount(0);

  await page.goto("/tr/learn/ku-kurmanji/no-such-lesson");
  await expect(page.getByRole("heading", { level: 1, name: "Bu sayfa bulunamadı" })).toBeVisible();
});

test("the about page names the licences and the tagline in the interface language", async ({ page }) => {
  await page.goto("/tr/about");
  await expect(page.getByText("Devletsiz ve tehlike altındaki diller için açık dijital okul").first()).toBeVisible();
  await expect(page.getByText(/Genel Kamu Lisansı/)).toBeVisible();
  await page.goto("/ku-sorani/about");
  await expect(page.locator("main")).not.toContainText("Affero General Public License");
});
