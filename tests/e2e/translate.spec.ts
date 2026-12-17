/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { mkdirSync, readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

/**
 * The translator's workbench with no helper at all (no model is set up on the test device, and
 * every /api/ route is blocked: a real GitHub token may exist on the machine that runs this).
 * Screenshots go to SHOTS_DIR when it is set.
 */

const SHOTS = process.env.SHOTS_DIR;
/** "390x844" or "1280x800": the screenshots are taken at this size (the device's own size otherwise). */
const VIEW = process.env.SHOTS_VIEWPORT?.match(/^(\d+)x(\d+)$/);
if (VIEW) test.use({ viewport: { width: Number(VIEW[1]), height: Number(VIEW[2]) }, isMobile: Number(VIEW[1]) < 600, hasTouch: Number(VIEW[1]) < 600 });

async function open(page: Page, url: string) {
  await page.route("**/api/**", (route) => route.abort());
  await page.goto(url);
  await page.waitForSelector("html[data-hydrated]");
}

async function shot(page: Page, name: string) {
  if (!SHOTS) return;
  mkdirSync(SHOTS, { recursive: true });
  const { width } = page.viewportSize() ?? { width: 0 };
  await page.screenshot({ path: `${SHOTS}/${name}-${width}.png`, fullPage: false });
}

interface NewProject {
  text: string;
  from?: string;
  to?: string;
  licence?: string;
  title?: string;
  pen?: string;
}

async function startProject(page: Page, p: NewProject) {
  await open(page, "/en/translate");
  await page.locator("[data-source-text]").fill(p.text);
  await page.locator("[data-meta-title]").fill(p.title ?? "Çîrok");
  await page.locator("[data-from]").selectOption(p.from ?? "tr");
  await page.locator("[data-to]").selectOption(p.to ?? "ku-kurmanji");
  if (p.pen) await page.locator("[data-pen-name]").fill(p.pen);
  // CC BY and CC BY-SA ask for the author and the source's address (docs/ADDING_OPEN_CONTENT.md).
  await page.locator("[data-meta-author]").fill("Esat");
  await page.locator("[data-meta-url]").fill("https://example.org/cirok");
  await page.locator("[data-licence]").selectOption(p.licence ?? "CC-BY-SA-4.0");
  await page.locator("[data-start]").click();
  await expect(page.locator("[data-workbench]")).toBeVisible();
}

const target = (page: Page) => page.locator("[data-current-segment] [data-target]");

test("the licence gate refuses a non-commercial source with a plain reason", async ({ page }) => {
  await open(page, "/en/translate");
  await page.locator("[data-source-text]").fill("Kedi uyudu.");
  await page.locator("[data-licence]").selectOption("CC-BY-NC");
  await expect(page.locator('[data-licence-refused="non-commercial"]')).toBeVisible();
  await expect(page.locator("[data-start]")).toBeDisabled();
  await page.locator("[data-licence]").selectOption("CC-BY-ND");
  await expect(page.locator('[data-licence-refused="no-derivatives"]')).toBeVisible();
  await page.locator("[data-licence]").selectOption("unknown");
  await expect(page.locator('[data-licence-refused="unknown"]')).toBeVisible();
  await expect(page.locator("[data-start]")).toBeDisabled();
  await page.locator("[data-licence]").selectOption("CC-BY-4.0");
  // CC BY asks for the author and the address of the source before work starts.
  await expect(page.locator("[data-record-problems]")).toBeVisible();
  await expect(page.locator("[data-start]")).toBeDisabled();
  await page.locator("[data-meta-author]").fill("Esat");
  await page.locator("[data-meta-url]").fill("https://example.org/kedi");
  await expect(page.locator("[data-record-problems]")).toHaveCount(0);
  await expect(page.locator("[data-start]")).toBeEnabled();
  // A public-domain text needs its EU basis: an author who died in 1980 is still protected.
  await page.locator("[data-licence]").selectOption("public-domain");
  await page.locator("[data-death-year]").fill("1980");
  await expect(page.locator("[data-record-problems]")).toBeVisible();
  await page.locator("[data-death-year]").fill("1951");
  await expect(page.locator("[data-start]")).toBeEnabled();
  await shot(page, "start");
});

test("translating by hand: flags, dismissal, glossary, reload, second reader — the helper stays off", async ({ page }) => {
  await startProject(page, { text: "Ahmet 1938 yılında doğdu. Kedi uyudu. Okul uzaktı.", pen: "Berfin" });
  await expect(page.locator("[data-progress]")).toContainText("0 of 3");

  // Sentence 1: a missing number is flagged; "It is right" dismisses it for good.
  await target(page).fill("Ahmet di wê salê de ji dayik bû.");
  const number = page.locator('[data-current-segment] [data-flag="number-missing"]');
  await expect(number).toContainText("1938");
  await shot(page, "workbench-flags");
  await number.locator("[data-dismiss]").click();
  await expect(number).toHaveCount(0);
  await page.locator("[data-approve]").click();

  // Sentence 2, by hand.
  await expect(page.locator("[data-current-segment] [data-source]")).toHaveText("Kedi uyudu.");
  await target(page).fill("Pisîk raza.");
  await page.locator("[data-approve]").click();
  await expect(page.locator("[data-progress]")).toContainText("2 of 3");

  // A glossary pair becomes a suggestion in the sentence that has the term.
  await page.locator('[data-tab="glossary"]').click();
  await page.locator("[data-term-source]").fill("okul");
  await page.locator("[data-term-target]").fill("dibistan");
  await page.locator("[data-term-add]").click();
  await expect(page.locator("[data-glossary-list]")).toContainText("dibistan");
  await shot(page, "glossary");
  await page.locator('[data-tab="translate"]').click();
  await expect(page.locator("[data-current-segment] [data-source]")).toHaveText("Okul uzaktı.");
  const suggestion = page.locator('[data-glossary-suggestions] [data-term="dibistan"]');
  await expect(suggestion).toBeVisible();
  await suggestion.click();
  await expect(target(page)).toHaveValue("dibistan");

  // The helper is not set up: the workbench says so, once, and works without it.
  await page.locator('[data-tab="helper"]').click();
  await expect(page.locator("[data-helper-none]")).toBeVisible();
  await expect(page.locator("[data-helper-warning]")).toContainText("Kurdish");

  // Reload keeps the work.
  await page.waitForTimeout(1200);
  await page.reload();
  await page.waitForSelector("html[data-hydrated]");
  await expect(page.locator("[data-progress]")).toContainText("2 of 3");
  await expect(target(page)).toHaveValue("dibistan");
  await target(page).fill("Dibistan dûr bû.");
  await page.locator("[data-approve]").click();
  await expect(page.locator("[data-progress]")).toContainText("3 of 3");
  // The dismissed flag stays dismissed.
  await page.locator("[data-segment-list] li").first().locator("button").click();
  await expect(page.locator('[data-current-segment] [data-flag="number-missing"]')).toHaveCount(0);

  // Reader view.
  await page.locator('[data-tab="read"]').click();
  await expect(page.locator("[data-reader-view]")).toContainText("Pisîk raza.");
  await shot(page, "reader-view");

  // The project file goes to a second reader …
  await page.locator('[data-tab="finish"]').click();
  const [download] = await Promise.all([page.waitForEvent("download"), page.locator("[data-save-project]").click()]);
  const file = await download.path();
  const translatorUrl = page.url();
  await page.goto("/en/translate");
  await page.waitForSelector("html[data-hydrated]");
  await page.locator("[data-open-project]").setInputFiles({ name: "cirok.agir-translation.json", mimeType: "application/json", buffer: readFileSync(file) });
  await page.locator("[data-reader-name]").fill("Rojda");
  await page.locator("[data-read-as-reader]").click();
  await expect(page.locator("[data-workbench][data-reading]")).toBeVisible();
  await page.locator("[data-segment-list] li").nth(1).locator("button").click();
  await page.locator("[data-agree]").click();
  await expect(page.locator("[data-current-segment] [data-status]")).toHaveAttribute("data-status", "reviewed");
  await page.locator("[data-comment]").fill("Belkî “razê” çêtir e?");
  await page.locator("[data-add-comment]").click();
  await expect(page.locator("[data-comments]")).toContainText("razê");
  await shot(page, "second-reader");
  await page.locator('[data-tab="finish"]').click();
  const [back] = await Promise.all([page.waitForEvent("download"), page.locator("[data-save-project]").click()]);
  const returned = await back.path();

  // … and comes back into the translator's copy.
  await page.goto(translatorUrl);
  await page.waitForSelector("html[data-hydrated]");
  await page.locator('[data-tab="finish"]').click();
  await page.locator("[data-merge-file]").setInputFiles({ name: "back.json", mimeType: "application/json", buffer: readFileSync(returned) });
  await expect(page.locator("[data-progress]")).toContainText("1 agreed by a second reader");
  // Finished work can be kept as a proposal only through the export gate; the text export is open.
  await expect(page.locator('[data-export="markdown"]')).toBeEnabled();
});

test("a right-to-left target is written and read right-aligned", async ({ page }) => {
  await startProject(page, { text: "Kedi uyudu. Okul uzaktı.", to: "ku-sorani" });
  await expect(target(page)).toHaveAttribute("dir", "rtl");
  await target(page).fill("پشیلەکە خەوت.");
  await page.locator("[data-approve]").click();
  await page.locator('[data-tab="read"]').click();
  const p = page.locator("[data-reader-view] p").first();
  const aligned = await p.evaluate((el) => {
    const span = el.querySelector("span")!;
    const box = el.getBoundingClientRect();
    const text = span.getBoundingClientRect();
    const pad = parseFloat(getComputedStyle(el).paddingRight);
    return { direction: getComputedStyle(span).direction, rightGap: box.right - pad - text.right, leftGap: text.left - box.left };
  });
  expect(aligned.direction).toBe("rtl");
  expect(Math.abs(aligned.rightGap)).toBeLessThan(4);
  expect(aligned.leftGap).toBeGreaterThan(40);
  await page.locator('[data-tab="translate"]').click();
  await shot(page, "rtl");
});

test("a 300-sentence book stays responsive: no long task over 200 ms while moving and typing", async ({ page, browserName }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __long: number[] };
    w.__long = [];
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) w.__long.push(e.duration);
    }).observe({ type: "longtask", buffered: true });
  });
  const chapters = Array.from({ length: 10 }, (_, c) => [`# Beş ${c + 1}`, ...Array.from({ length: 6 }, (_, p) => Array.from({ length: 5 }, (_, s) => `Cümle ${c + 1}.${p + 1}.${s + 1} burada yazıyor.`).join(" "))].join("\n\n")).join("\n\n");
  await open(page, "/en/translate");
  await page.locator("[data-source-text]").fill(chapters);
  await page.locator("[data-source-markdown]").check();
  await page.locator("[data-meta-title]").fill("Pirtûka mezin");
  await page.locator("[data-licence]").selectOption("CC0-1.0");
  await page.locator("[data-start]").click();
  await expect(page.locator("[data-workbench]")).toBeVisible();
  await expect(page.locator("[data-progress]")).toContainText("of 310");
  // The measurement means something only where the browser reports long tasks.
  const reportsLongTasks = await page.evaluate(() => PerformanceObserver.supportedEntryTypes.includes("longtask"));
  // Firefox and WebKit do not report long tasks at all, so there is nothing to measure there; Chromium must.
  test.skip(!reportsLongTasks && browserName !== "chromium", "this browser does not report long tasks");
  expect(reportsLongTasks).toBe(true);
  const atStart = await page.evaluate(() => (window as unknown as { __long: number[] }).__long);
  console.log(`[translate perf] creating the 310-sentence project: longTasks=${atStart.length} longest=${Math.round(Math.max(0, ...atStart))}ms`);

  await page.evaluate(() => ((window as unknown as { __long: number[] }).__long = []));
  const started = Date.now();
  for (let part = 0; part < 9; part++) {
    await page.mouse.wheel(0, 3000);
    await page.locator("[data-segment-list] li").nth(5).locator("button").click();
    await target(page).fill(`Hevok ${part} li vir hatiye nivîsandin.`);
    await page.locator("[data-approve]").click();
    await page.locator("[data-next-part]").click();
  }
  const elapsed = Date.now() - started;
  const long = await page.evaluate(() => (window as unknown as { __long: number[] }).__long);
  const worst = long.length ? Math.max(...long) : 0;
  test.info().annotations.push({ type: "performance", description: `9 parts moved, scrolled and edited in ${elapsed} ms; long tasks: ${long.length}, longest ${Math.round(worst)} ms` });
  console.log(`[translate perf] parts=9 elapsed=${elapsed}ms longTasks=${long.length} longest=${Math.round(worst)}ms all=${JSON.stringify(long.map(Math.round))}`);
  expect(worst).toBeLessThan(200);
  await expect(page.locator("[data-progress]")).toContainText("9 of 310");
});
