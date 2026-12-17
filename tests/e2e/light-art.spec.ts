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

test.describe("light art", () => {
  test("lesson pictures are drawn, never shown as emoji, and number pictures use the locale's numerals", async ({ page }) => {
    await open(page, "/ku-kurmanji/learn/ku-kurmanji/hejmar");
    await expect(page.locator("svg[data-art]").first()).toBeVisible();
    const keycap = page.locator('svg[data-art^="digit-"]').first();
    await expect(keycap).toBeVisible();
    await expect(keycap.locator("text")).toHaveText("1");
    // The page text holds no emoji: pictures are strokes.
    const body = await page.locator("main").innerText();
    expect(body).not.toMatch(/\p{Extended_Pictographic}/u);

    await open(page, "/ku-sorani/learn/ku-kurmanji/hejmar");
    await expect(page.locator('svg[data-art^="digit-"]').first().locator("text")).toHaveText("١");
  });

  test("the picture of a colour is stroked in that colour", async ({ page }) => {
    await open(page, "/ku-kurmanji/learn/ku-kurmanji/rengan-kom-bike");
    const red = page.locator('svg[data-art="red"] path').first();
    await expect(red).toBeVisible();
    expect(await red.evaluate((el) => getComputedStyle(el).stroke)).toBe("rgb(255, 75, 75)");
  });
});
