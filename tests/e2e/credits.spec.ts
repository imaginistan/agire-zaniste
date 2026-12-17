/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import AxeBuilder from "@axe-core/playwright";
import { mkdirSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

/**
 * Credits for work from elsewhere (docs/DECISIONS.md, "Credits for open content from elsewhere").
 *
 * The library has no third-party book yet, so the book tests use the two invented fixture books in
 * tests/fixtures/library, which exist only in a build made with AGIR_E2E_FIXTURES=1. Without them
 * those tests are skipped and say why; the credits page, the hidden links and the typefaces'
 * credits are checked in every build. Screenshots go to SHOTS_DIR when it is set.
 */

const SHOTS = process.env.SHOTS_DIR;
const STORYBOOK = "/library/ku-kurmanji/fixture-ewra-picuk";
const POEM = "/library/ku-sorani/fixture-helbest";

async function open(page: Page, url: string) {
  const response = await page.goto(url);
  await page.waitForSelector("html[data-hydrated]");
  return response;
}

async function shots(page: Page, name: string) {
  if (!SHOTS) return;
  mkdirSync(SHOTS, { recursive: true });
  for (const [w, h] of [
    [390, 844],
    [1280, 800],
  ]) {
    await page.setViewportSize({ width: w, height: h });
    await page.waitForTimeout(200);
    await page.screenshot({ path: `${SHOTS}/${name}-${w}x${h}.png`, fullPage: true });
  }
}

async function axe(page: Page) {
  await page.waitForTimeout(700);
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
}

async function hasFixtures(page: Page): Promise<boolean> {
  const response = await page.request.get(`/en${STORYBOOK}`);
  return response.status() === 200;
}

test("the credits page lists third-party work by source and licence, with counts", async ({ page }) => {
  await open(page, "/en/credits");
  await expect(page.getByRole("heading", { level: 1, name: "Credits" })).toBeVisible();
  await expect(page.locator("[data-credits-counts]")).toContainText(/\d+ works and parts from \d+ sources, under \d+ licences/);
  // The app's own typefaces are credited from CREDITS.json.
  const fonts = page.locator("[data-credits-group]", { hasText: "Vazirmatn" });
  await expect(fonts.getByRole("heading", { level: 2 })).toContainText("SIL Open Font License 1.1");
  await expect(fonts.getByText("Part of the app itself").first()).toBeVisible();
  await expect(page.getByText(/Everything else was made by this school's teachers/)).toBeVisible();
  if (await hasFixtures(page)) {
    const group = page.locator("[data-credits-group]", { hasText: "Example Storybooks" });
    await expect(group.getByRole("heading", { level: 2 })).toContainText("Creative Commons Attribution 4.0 (CC BY 4.0)");
    await expect(group.getByRole("link", { name: "Ewra piçûk (fixture)" })).toHaveAttribute("href", `/en${STORYBOOK}`);
    await expect(page.locator("[data-credits-group]", { hasText: "Example Archive" }).first()).toContainText("Public domain");
  }
  await axe(page);
  await shots(page, "credits-en");
});

test("the links to the credits page are hidden where its words are not translated; the page opens by address", async ({ page }) => {
  // The three complete languages (English, Turkish, Kurmanji) have the credits' words; the growing ones not yet.
  for (const locale of ["en", "tr", "ku-kurmanji"]) {
    for (const screen of ["/about", "/library"]) {
      await open(page, `/${locale}${screen}`);
      // The page's own link; the Menu carries one more (in its closed panel) where the words are translated.
      await expect(page.locator(`main a[href="/${locale}/credits"]`)).toHaveCount(1);
      await expect(page.locator(`dialog[data-menu-sheet] a[href="/${locale}/credits"]`)).toHaveCount(1);
    }
  }
  for (const locale of ["ku-sorani", "ku-zazaki", "ar", "fa"]) {
    for (const screen of ["/about", "/library"]) {
      await open(page, `/${locale}${screen}`);
      await expect(page.locator(`a[href="/${locale}/credits"]`)).toHaveCount(0);
    }
  }
  const response = await open(page, "/ku-sorani/credits");
  expect(response?.status()).toBe(200);
  await expect(page.locator("[data-credits-counts]")).toBeVisible();
  await open(page, "/tr/credits");
  await expect(page.getByRole("heading", { level: 1, name: "Emeği geçenler" })).toBeVisible();
  await shots(page, "credits-tr");
});

test("a book from elsewhere ends with where it comes from, with no request leaving the school", async ({ page }) => {
  test.skip(!(await hasFixtures(page)), "needs a build made with AGIR_E2E_FIXTURES=1 (tests/fixtures/library)");
  const outside: string[] = [];
  page.on("request", (r) => {
    const url = new URL(r.url());
    if (!["localhost", "127.0.0.1"].includes(url.hostname)) outside.push(r.url());
  });
  await open(page, `/en${STORYBOOK}`);
  const panel = page.locator("[data-attribution-panel]");
  await expect(panel.getByRole("heading", { level: 2, name: "Where this comes from" })).toBeVisible();
  const work = panel.locator("[data-attribution-record]").first();
  await expect(work).toContainText("Work: The Little Cloud (invented test fixture)");
  await expect(work).toContainText("Author:Example Author");
  await expect(work).toContainText("Illustrator:Example Illustrator");
  await expect(work).toContainText("Translator:Berfin");
  await expect(work.getByRole("link", { name: "Creative Commons Attribution 4.0 (CC BY 4.0)" })).toHaveAttribute("href", "https://creativecommons.org/licenses/by/4.0/");
  await expect(work.getByRole("link", { name: "Example Storybooks" })).toHaveAttribute("href", "https://example.org/storybooks/little-cloud");
  await expect(work.locator("blockquote")).toHaveText("This story was first published by Example Storybooks (test fixture credit line, kept word for word).");
  const passage = panel.locator("[data-attribution-record]").nth(1);
  await expect(passage).toContainText("Text: Four lines of an invented old poem");
  await expect(passage).toContainText("Public domain in the EU: the author died in 1920");
  await expect(passage).toContainText("excerpted, translated (four lines)");
  // The school's own licence line stays beside the third-party credits.
  await expect(panel.locator("[data-attribution-own]")).toHaveText("This version is shared under Creative Commons Attribution-ShareAlike 4.0 (CC BY-SA 4.0), by Berfin.");
  // Plain links only: nothing was fetched from another host to show the credits.
  expect(outside).toEqual([]);
  await axe(page);
  await shots(page, "book-panel-en");
});

test("the credits print with the page and keep their addresses on paper", async ({ page }) => {
  test.skip(!(await hasFixtures(page)), "needs a build made with AGIR_E2E_FIXTURES=1 (tests/fixtures/library)");
  await open(page, `/en${STORYBOOK}`);
  await page.emulateMedia({ media: "print" });
  const panel = page.locator("[data-attribution-panel]");
  await expect(panel).toBeVisible();
  const style = await panel.evaluate((el) => {
    const s = getComputedStyle(el);
    const licence = el.querySelector("a[data-print-url]")!;
    return { color: s.color, background: s.backgroundColor, after: getComputedStyle(licence, "::after").content };
  });
  expect(style.color).toBe("rgb(0, 0, 0)");
  expect(style.background).toBe("rgb(255, 255, 255)");
  expect(style.after).toContain("https://");
  // Header, navigation and footer stay off the paper; the credits do not.
  await expect(page.locator("header.no-print")).toBeHidden();
  await shots(page, "book-panel-print");
  await page.emulateMedia({ media: "screen" });
});

test("right-to-left: the panel follows the interface and keeps names in their own direction", async ({ page }) => {
  test.skip(!(await hasFixtures(page)), "needs a build made with AGIR_E2E_FIXTURES=1 (tests/fixtures/library)");
  await open(page, `/ar${POEM}`);
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  const panel = page.locator("[data-attribution-panel]");
  await expect(panel).toBeVisible();
  expect(await panel.evaluate((el) => getComputedStyle(el).direction)).toBe("rtl");
  // The Latin title is isolated so the right-to-left page does not reorder it.
  await expect(panel.locator("cite[dir=auto]")).toHaveText("An invented poem (test fixture)");
  // Years are written with the interface's own digits.
  await expect(panel).toContainText("the author died in ١٩٤٠");
  // Heading sits at the right edge of the panel in a right-to-left interface.
  const [box, heading] = await Promise.all([panel.boundingBox(), panel.getByRole("heading", { level: 2 }).boundingBox()]);
  expect(box && heading && Math.abs(box.x + box.width - (heading.x + heading.width))).toBeLessThan(40);
  await axe(page);
  await shots(page, "book-panel-rtl-ar");
  await open(page, `/ku-sorani${POEM}`);
  await expect(page.locator("[data-attribution-panel]")).toBeVisible();
  await open(page, "/fa/credits");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await axe(page);
  await shots(page, "credits-rtl-fa");
});

test("a book of the school's own shows no third-party panel", async ({ page }) => {
  await open(page, "/en/library/ku-kurmanji/pisika-bicuk-u-sterk");
  await expect(page.locator("[data-attribution-panel]")).toHaveCount(0);
});
