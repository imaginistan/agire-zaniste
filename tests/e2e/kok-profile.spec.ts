/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { expect, test, type Page } from "@playwright/test";

/**
 * The profile sheet, the Kök rows of the index pages, and the learning record named as such
 * (docs/DECISIONS.md #68).
 */

async function open(page: Page, url: string) {
  await page.goto(url);
  await page.waitForSelector("html[data-hydrated]");
}

async function profile(page: Page) {
  await page.locator("[data-shell-menu]:visible").first().click();
  const sheet = page.locator("[data-menu-sheet][open]");
  await expect(sheet).toBeVisible();
  return sheet;
}

test("the menu opens the profile part: a pen name kept on the device, the record, settings and the charter", async ({ page, context }) => {
  for (const url of ["/tr", "/tr/library"]) {
    await open(page, url);
    const sheet = await profile(page);
    await expect(sheet.locator("[data-menu-link=record]")).toHaveAttribute("href", "/tr/record");
    await expect(sheet.locator("[data-menu-link=record]")).toContainText("Öğrenim kaydım");
    await expect(sheet.locator("[data-menu-link=settings]")).toHaveAttribute("href", "/tr/settings");
    await expect(sheet.locator("[data-menu-link=charter]")).toHaveAttribute("href", "/tr/about");
    await page.keyboard.press("Escape");
    await expect(sheet).toBeHidden();
    await expect(page.locator("[data-shell-menu]:visible").first()).toBeFocused();
  }
  const sheet = await profile(page);
  await sheet.locator("[data-profile-pen-name]").fill("Rojda");
  await sheet.locator("[data-profile-pen-name]").blur();
  await page.reload();
  await page.waitForSelector("html[data-hydrated]");
  const again = await profile(page);
  await expect(again.locator("[data-profile-pen-name]")).toHaveValue("Rojda");
  await again.locator("[data-menu-link=record]").click();
  await expect(page).toHaveURL(/\/tr\/record$/);
  expect((await context.cookies()).length).toBe(0);
});

test("in Kurmanji the menu leads to the learning record; in a growing language to the level certificate", async ({ page }) => {
  await open(page, "/ku-kurmanji");
  let sheet = await profile(page);
  await expect(sheet.locator("[data-menu-link=record]")).toHaveAttribute("href", "/ku-kurmanji/record");
  await expect(sheet.locator("[data-menu-link=record]")).toContainText("Tomara min a hînbûnê");
  await open(page, "/ku-sorani/gate/share");
  sheet = await profile(page);
  await expect(sheet.locator("[data-menu-link=record]")).toHaveAttribute("href", "/ku-sorani/diploma");
});

test("the index pages list their items as Kök rows on paper, never filled blocks", async ({ page }) => {
  await open(page, "/tr/learn/ku-kurmanji");
  for (const [url, selector] of [
    ["/tr/library", "[data-book]"],
    ["/tr/tv", "[data-video]"],
    ["/tr/academy", "[data-programme]"],
  ] as const) {
    await open(page, url);
    const rows = page.locator(`main .kok-rows ${selector}`);
    await expect(rows.first(), url).toBeVisible();
    const backgrounds = await rows.evaluateAll((all) => all.map((a) => getComputedStyle(a).backgroundColor));
    for (const background of backgrounds) expect([url, background]).toEqual([url, "rgba(0, 0, 0, 0)"]);
    await expect(page.locator("main .cira-btn.min-h-32"), url).toHaveCount(0);
  }
  // The garden asks for a language with rows too (no learned language with a garden kept yet).
  await page.evaluate(() => new Promise<void>((resolve) => {
    const req = indexedDB.deleteDatabase("keyval-store");
    req.onsuccess = req.onerror = req.onblocked = () => resolve();
  }));
  await open(page, "/tr/garden");
  await expect(page.locator("[data-garden=choose] .kok-rows [data-garden-language]").first()).toBeVisible();
});

test("the share gate names one place for the learning record, and the level certificate is reached from inside it", async ({ page }) => {
  for (const [locale, words] of [
    ["tr", /diploma/i],
    ["en", /diploma/i],
    ["ku-kurmanji", /dîploma/i],
  ] as const) {
    await open(page, `/${locale}/gate/share`);
    await expect(page.locator("main [data-place='/record']")).toHaveCount(1);
    await expect(page.locator("main [data-place='/diploma']")).toHaveCount(0);
    expect(await page.locator("main").innerText()).not.toMatch(words);
    await page.locator("main [data-place='/record'] a").click();
    await expect(page).toHaveURL(new RegExp(`/${locale}/record$`));
    await page.waitForSelector("[data-record-view]");
    await expect(page.locator("[data-record-certificate]")).toHaveAttribute("href", `/${locale}/diploma`);
    // The record says plainly it is not a diploma; nothing else on the page calls itself one.
    const text = (await page.locator("main").innerText()).replace(/[^.]*(not a diploma|Diploma, derece|ne dîploma)[^.]*\./gi, "");
    expect(text).not.toMatch(words);
  }
  await open(page, "/ku-sorani/gate/share");
  await expect(page.locator("main [data-place='/diploma']")).toHaveCount(1);
  await expect(page.locator("main [data-place='/record']")).toHaveCount(0);
});
