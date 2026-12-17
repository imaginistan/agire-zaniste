/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { expect, test, type Page } from "@playwright/test";

/**
 * Spelling help in the translator's workbench (docs/DECISIONS.md #66): the dictionary is read only
 * after a project whose target language has one is open, only from this school's own address, a
 * misspelt word is flagged as advice, "This word is right" removes the flag for good (it is kept
 * in the project), and a language without a dictionary asks for nothing. Every /api/ route is
 * blocked, as in translate.spec.ts.
 */

const DICTIONARY = "/content/third-party/kurdish-hunspell/";

async function startProject(page: Page, to: string, text = "Kedi uyudu.") {
  await page.route("**/api/**", (route) => route.abort());
  await page.goto("/en/translate");
  await page.waitForSelector("html[data-hydrated]");
  await page.locator("[data-source-text]").fill(text);
  await page.locator("[data-meta-title]").fill("Çîrok");
  await page.locator("[data-from]").selectOption("tr");
  await page.locator("[data-to]").selectOption(to);
  // CC BY-SA asks for the author and the source's address before work starts (docs/ADDING_OPEN_CONTENT.md).
  await page.locator("[data-meta-author]").fill("Esat");
  await page.locator("[data-meta-url]").fill("https://example.org/cirok");
  await page.locator("[data-licence]").selectOption("CC-BY-SA-4.0");
  await page.locator("[data-start]").click();
  await expect(page.locator("[data-workbench]")).toBeVisible();
}

const target = (page: Page) => page.locator("[data-current-segment] [data-target]");
const unknown = (page: Page) => page.locator('[data-current-segment] [data-flag="unknown-words"]');

test("a Kurmanji project: the word list is read after the workbench opens, from our own address only; a misspelling is advice and \"This word is right\" stays", async ({ page, baseURL }) => {
  const origin = new URL(baseURL ?? "http://localhost:3000").origin;
  const requests: { url: string; at: "before" | "after" }[] = [];
  let open = false;
  page.on("request", (r) => requests.push({ url: r.url(), at: open ? "after" : "before" }));
  await page.route("**/api/**", (route) => route.abort());
  await page.goto("/en/translate");
  await page.waitForSelector("html[data-hydrated]");
  // The start screen of the workbench asks for no dictionary.
  expect(requests.filter((r) => r.url.includes(DICTIONARY))).toEqual([]);
  open = true;
  await startProject(page, "ku-kurmanji");

  await target(page).fill("Pisîk raza.");
  await expect(page.locator("[data-spelling-credit]")).toContainText("KurdishHunspell");
  await expect(page.locator("[data-spelling-credit]")).toContainText("CC BY-SA 4.0");
  await expect(page.locator("[data-spelling-credit]")).toContainText("volunteers");
  await target(page).fill("Pisîk razaaaa.");
  await expect(unknown(page)).toContainText("razaaaa");
  // Advice: the text is untouched, nothing blocks approving, and the sentence is a plain one.
  await expect(target(page)).toHaveValue("Pisîk razaaaa.");
  await expect(page.locator("[data-approve]")).toBeEnabled();
  await unknown(page).locator("[data-use-words]").click();
  await expect(unknown(page)).toHaveCount(0);
  await expect(target(page)).toHaveValue("Pisîk razaaaa.");
  await page.locator('[data-tab="glossary"]').click();
  await expect(page.locator("[data-used-words]")).toContainText("razaaaa");
  await page.locator('[data-tab="translate"]').click();

  await page.waitForTimeout(1200);
  await page.reload();
  await page.waitForSelector("html[data-hydrated]");
  await expect(target(page)).toHaveValue("Pisîk razaaaa.");
  await page.waitForTimeout(1500);
  await expect(unknown(page)).toHaveCount(0);
  // Another misspelling is still flagged, so the silence above is the list and not a broken checker.
  await target(page).fill("Pisîk razaaaa nanaanaa.");
  await expect(unknown(page)).toContainText("nanaanaa");
  await expect(unknown(page)).not.toContainText("razaaaa");

  const fromDictionary = requests.filter((r) => r.url.includes(DICTIONARY));
  expect(fromDictionary.length).toBeGreaterThanOrEqual(2);
  for (const r of fromDictionary) expect(r.at).toBe("after");
  expect(fromDictionary.some((r) => r.url.includes("/kmr/kmr-Latn.dic"))).toBe(true);
  // Never a word list of another language, and every request of the whole journey stays on our own address.
  expect(fromDictionary.some((r) => r.url.includes("/ckb/"))).toBe(false);
  const foreign = requests.map((r) => r.url).filter((u) => /^https?:/.test(u) && new URL(u).origin !== origin);
  expect(foreign).toEqual([]);
});

test("a Sorani project reads the Sorani list; a Zazaki project reads none and keeps the small lexicon", async ({ page }) => {
  const requests: string[] = [];
  page.on("request", (r) => requests.push(r.url()));
  await startProject(page, "ku-zazaki");
  await target(page).fill("Pisîng razayo.");
  await page.waitForTimeout(1500);
  expect(requests.filter((u) => u.includes(DICTIONARY))).toEqual([]);
  await expect(page.locator("[data-spelling-credit]")).toHaveCount(0);

  await startProject(page, "ku-sorani");
  await target(page).fill("پشیلە نووست");
  await expect(page.locator("[data-spelling-credit]")).toBeVisible();
  await target(page).fill("پشیلە نووستتتتت");
  await expect(unknown(page)).toBeVisible();
  expect(requests.some((u) => u.includes(`${DICTIONARY}ckb/ckb-Arab.dic`))).toBe(true);
  expect(requests.some((u) => u.includes("/kmr/"))).toBe(false);
});

// The same journey with and without a dictionary: the word list adds no long task of its own (the worker does the work).
for (const [to, typed, label] of [
  ["ku-zazaki", "پشیلە نووست", "no dictionary (baseline)"],
  ["ku-sorani", "پشیلە نووست", "Sorani dictionary"],
] as const) {
  test(`typing at 4x slower CPU with ${label}: no long task on the page over 400 ms`, async ({ page, browserName }, info) => {
    await page.addInitScript(() => {
      (window as unknown as { __long: number[] }).__long = [];
      // Only Chromium reports long tasks; elsewhere observing them would throw, and the journey below still runs.
      if (PerformanceObserver.supportedEntryTypes.includes("longtask")) {
        new PerformanceObserver((list) => list.getEntries().forEach((e) => (window as unknown as { __long: number[] }).__long.push(e.duration))).observe({ type: "longtask", buffered: true });
      }
    });
    // CPU throttling goes through the Chrome DevTools Protocol, which only Chromium offers; Firefox and WebKit type at full speed.
    if (browserName === "chromium") {
      const cdp = await page.context().newCDPSession(page);
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    }
    await startProject(page, to);
    await target(page).pressSequentially(`${typed} و بەرەو ماڵەوە چوو`, { delay: 30 });
    if (to === "ku-sorani") await expect(page.locator("[data-spelling-credit]")).toBeVisible();
    await page.waitForTimeout(1000);
    await target(page).pressSequentially(" ئاوو", { delay: 30 });
    if (to === "ku-sorani") await expect(unknown(page)).toBeVisible();
    // The typing journey and its spelling advice above are checked in every browser. The measurement means something
    // only where the browser reports long tasks: Firefox and WebKit do not report them at all; Chromium must.
    const reportsLongTasks = await page.evaluate(() => PerformanceObserver.supportedEntryTypes.includes("longtask"));
    test.skip(!reportsLongTasks && browserName !== "chromium", "this browser does not report long tasks and cannot throttle the CPU");
    expect(reportsLongTasks).toBe(true);
    const long = await page.evaluate(() => (window as unknown as { __long: number[] }).__long);
    const longest = Math.max(0, ...long);
    info.annotations.push({ type: "longest long task at 4x (ms)", description: String(Math.round(longest)) });
    expect(longest).toBeLessThan(400);
  });
}
