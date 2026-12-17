/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { expect, test, type Browser, type Page } from "@playwright/test";
import { scriptsKept } from "./offline";

/**
 * The language entrance under the ground (docs/DECISIONS.md #68): the bare address asks a first
 * visitor for the interface language, with the browser's language highlighted; a returning visitor
 * goes straight to the tree of the language kept on the device. No cookie is ever set.
 */

const ORDER = ["ku-kurmanji", "ku-sorani", "ku-zazaki", "tr", "en", "ar", "fa"];
const GROWING = ["ku-sorani", "ku-zazaki", "ar", "fa"];

async function visitor(browser: Browser, locale: string, acceptLanguage: string, options: { reducedMotion?: "reduce" } = {}) {
  const context = await browser.newContext({ locale, extraHTTPHeaders: { "Accept-Language": acceptLanguage }, ...options });
  return { context, page: await context.newPage() };
}

async function door(page: Page) {
  await page.goto("/");
  await expect(page.locator("[data-entrance]")).toBeVisible();
  return page.locator("[data-entrance]");
}

async function landedOn(page: Page, locale: string) {
  await expect(page).toHaveURL(new RegExp(`/${locale}$`));
  await expect(page.locator("[data-entrance]")).toHaveCount(0);
  await expect(page.locator(".kok-home")).toBeVisible();
  await expect(page.locator(".stage .gate")).toHaveCount(5);
}

for (const [locale, acceptLanguage, own, chooses] of [
  ["tr", "tr-TR,tr;q=0.9", "tr", "ku-kurmanji"],
  ["ku", "ku,tr;q=0.5", "ku-kurmanji", "tr"],
] as const) {
  test(`a first visitor with a ${own} browser meets the entrance, chooses ${chooses} and lands on its tree`, async ({ browser }) => {
    const { context, page } = await visitor(browser, locale, acceptLanguage);
    const entrance = await door(page);
    await expect(page).toHaveURL(/\/$/);
    // Seven real links in a nav, in their own names and scripts; the browser's language holds the focus.
    const links = entrance.locator("nav .ln-b");
    await expect(links).toHaveCount(7);
    expect(await links.evaluateAll((all) => all.map((a) => a.getAttribute("data-locale")))).toEqual(ORDER);
    await expect(entrance.locator(`.ln-b[data-locale="${own}"]`)).toBeFocused();
    await expect(entrance.locator('.ln-b[data-locale="ku-sorani"]')).toHaveAttribute("dir", "rtl");
    await expect(entrance.locator('.ln-b[data-locale="ku-sorani"] .ln-n')).toHaveText("سۆرانی");
    // Growing languages carry the sprout and say so in their own words; complete ones do not.
    for (const code of ORDER) {
      const link = entrance.locator(`.ln-b[data-locale="${code}"]`);
      await expect(link.locator(".ln-sp")).toHaveCount(GROWING.includes(code) ? 1 : 0);
    }
    await expect(page.locator("#ln-n-ar")).toHaveAttribute("lang", "ar");
    await expect(page.locator("#ln-n-ku-zazaki")).toHaveText(/./);
    // The canvas is a picture only and gets drawn.
    await expect(entrance).toHaveAttribute("data-drawn", "1");
    await expect(entrance.locator("canvas").first()).toHaveAttribute("aria-hidden", "true");

    await entrance.locator(`.ln-b[data-locale="${chooses}"]`).click();
    await landedOn(page, chooses);
    expect(await page.evaluate(() => localStorage.getItem("kok-locale"))).toBe(chooses);
    expect((await context.cookies()).length).toBe(0);

    // A returning visitor goes straight to the tree of the language kept on the device.
    await page.goto("/");
    await landedOn(page, chooses);
    await context.close();
  });
}

test("the keyboard path: the arrows walk the roots and Enter takes one", async ({ browser }) => {
  const { context, page } = await visitor(browser, "tr-TR", "tr-TR");
  const entrance = await door(page);
  await expect(entrance.locator('.ln-b[data-locale="tr"]')).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(entrance.locator('.ln-b[data-locale="en"]')).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowUp");
  await expect(entrance.locator('.ln-b[data-locale="ku-zazaki"]')).toBeFocused();
  // The growing note is read with the name.
  await expect(entrance.locator('.ln-b[data-locale="ku-zazaki"]')).toHaveAttribute("aria-describedby", "ln-n-ku-zazaki");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await expect(entrance.locator('.ln-b[data-locale="en"]')).toBeFocused();
  await page.keyboard.press("Enter");
  await landedOn(page, "en");
  await context.close();
});

test("the plain list holds the same seven links and no canvas", async ({ browser }) => {
  const { context, page } = await visitor(browser, "tr-TR", "tr-TR");
  const entrance = await door(page);
  await entrance.locator(".ent-listbtn").click();
  await expect(entrance).toHaveClass(/as-list/);
  await expect(entrance.locator("canvas").first()).toBeHidden();
  await expect(entrance.locator("nav .ln-b")).toHaveCount(7);
  await expect(entrance.locator('.ln-b[data-locale="fa"] .ln-st')).toBeVisible();
  await entrance.locator('.ln-b[data-locale="tr"]').click();
  await landedOn(page, "tr");
  await context.close();
});

test("with reduced motion the choice fades instead of climbing", async ({ browser }) => {
  const { context, page } = await visitor(browser, "tr-TR", "tr-TR", { reducedMotion: "reduce" });
  const entrance = await door(page);
  await page.evaluate(() => {
    const seen: string[] = [];
    (window as unknown as { seen: string[] }).seen = seen;
    new MutationObserver(() => {
      const el = document.querySelector("[data-entrance]");
      if (el) seen.push(`${el.getAttribute("data-climb") ?? ""}|${el.classList.contains("rising")}`);
    }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ["class", "data-climb"] });
  });
  await entrance.locator('.ln-b[data-locale="tr"]').click();
  await landedOn(page, "tr");
  const seen = await page.evaluate(() => (window as unknown as { seen: string[] }).seen);
  expect(seen).toContain("fade|false");
  expect(seen.some((s) => s.startsWith("climb") || s.endsWith("|true"))).toBe(false);
  await context.close();
});

test("without reduced motion the choice climbs the root", async ({ browser }) => {
  const { context, page } = await visitor(browser, "tr-TR", "tr-TR");
  const entrance = await door(page);
  await expect(entrance).toHaveAttribute("data-drawn", "1");
  await entrance.locator('.ln-b[data-locale="tr"]').click();
  await expect(entrance).toHaveAttribute("data-climb", "climb");
  await landedOn(page, "tr");
  await context.close();
});

test("choosing a right-to-left language flips the direction, and a growing one says it is growing", async ({ browser }) => {
  const { context, page } = await visitor(browser, "tr-TR", "tr-TR");
  const entrance = await door(page);
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
  await entrance.locator('.ln-b[data-locale="ar"]').click();
  await landedOn(page, "ar");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator("html")).toHaveAttribute("lang", "ar");
  await expect(page.locator("p[data-growing]")).toBeVisible();
  await context.close();
});

test("the menu's language select offers the same seven choices and keeps the one taken", async ({ browser }) => {
  const { context, page } = await visitor(browser, "tr-TR", "tr-TR");
  await page.goto("/tr");
  await page.waitForSelector("html[data-hydrated]");
  await expect(page.locator("[data-entrance]")).toHaveCount(0);
  await page.locator("[data-shell-menu]:visible").first().click();
  const sheet = page.locator("[data-menu-sheet][open]").first();
  const select = sheet.locator("select[data-ui-language]");
  expect(await select.locator("option").evaluateAll((all) => all.map((o) => o.getAttribute("data-ui-locale")))).toEqual(ORDER);
  // Each option is written in its own language; the growing ones carry the sprout, the complete ones do not.
  for (const code of ORDER) {
    const option = select.locator(`option[data-ui-locale="${code}"]`);
    await expect(option).toHaveAttribute("lang", /./);
    await expect(select.locator(`option[data-ui-locale="${code}"][data-grow]`)).toHaveCount(GROWING.includes(code) ? 1 : 0);
    expect(((await option.textContent()) ?? "").includes("\u{1F331}"), code).toBe(GROWING.includes(code));
  }
  await select.selectOption("ku-kurmanji");
  await expect(page).toHaveURL(/\/ku-kurmanji$/);
  await page.goto("/");
  await landedOn(page, "ku-kurmanji");
  await context.close();
});

test("the entrance opens offline at the bare address once it was seen", async ({ browser }) => {
  const { context, page } = await visitor(browser, "tr-TR", "tr-TR");
  let entrance = await door(page);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await entrance.locator('.ln-b[data-locale="tr"]').click();
  await landedOn(page, "tr");
  await scriptsKept(page);
  await page.goto("/");
  await landedOn(page, "tr");
  await scriptsKept(page);
  await expect.poll(async () => page.evaluate(async () => !!(await caches.match("/")))).toBe(true);
  await page.evaluate(() => localStorage.removeItem("kok-locale"));
  await context.setOffline(true);
  entrance = await door(page);
  await expect(entrance.locator('.ln-b[data-locale="tr"]')).toBeFocused();
  await entrance.locator('.ln-b[data-locale="tr"]').click();
  await expect(page).toHaveURL(/\/tr$/);
  await expect(page.locator("[data-entrance]")).toHaveCount(0);
  await context.setOffline(false);
  await context.close();
});
