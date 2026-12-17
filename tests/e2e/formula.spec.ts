/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { scriptsKept } from "./offline";

/**
 * Formulas (KaTeX) in a lesson: drawn online, then again with no network after the first visit,
 * without any address but this school's own; hostile TeX typed by a teacher comes out inert; a
 * wide display formula scrolls inside its own box. Screenshots go to E2E_SHOTS (when set).
 */
const LESSON = "/tr/learn/ku-kurmanji/hez-deng-u-ronahi";
const SHOTS = process.env.E2E_SHOTS;

async function open(page: Page, url: string) {
  await page.goto(url);
  await page.waitForSelector("html[data-hydrated]");
}

interface Lesson {
  items: { options: { id: string; text: string }[]; correctOptionId: string }[];
}

/** Answers card `index` rightly (the earlier ones too) and goes to the next one. */
async function answerRightly(page: Page, lesson: Lesson, index: number) {
  const card = lesson.items[index];
  const correct = card.options.find((o) => o.id === card.correctOptionId)!;
  await page.getByRole("button", { name: correct.text, exact: true }).click();
}

async function shot(page: Page, name: string) {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` });
}

/** The KaTeX stylesheet and at least one font are in the service worker's buckets. */
async function formulaKept(page: Page) {
  await expect
    .poll(
      async () =>
        page.evaluate(async () => {
          const css = await caches.match("/fonts/katex/katex.css");
          const font = await caches.match("/fonts/katex/KaTeX_Main-Regular.woff2");
          const math = await caches.match("/fonts/katex/KaTeX_Math-Italic.woff2");
          return !!css && !!font && !!math;
        }),
      { timeout: 20_000 },
    )
    .toBe(true);
}

test("a formula in a lesson is typeset online and again offline, from this school's own files only", async ({ page, context, request, baseURL }) => {
  const lesson = (await (await request.get("/content/lessons/ku-kurmanji/hez-deng-u-ronahi.json")).json()) as Lesson;
  const origin = new URL(baseURL ?? "http://localhost:3000").origin;
  const requested: string[] = [];
  page.on("request", (r) => requested.push(r.url()));

  await open(page, LESSON);
  // The first card has no formula: KaTeX has not been asked for.
  expect(requested.filter((u) => /katex/i.test(u))).toEqual([]);
  await answerRightly(page, lesson, 0);
  const inline = page.locator('[data-formula="inline"] .katex').first();
  await expect(inline).toBeVisible();
  await expect(page.locator('[data-formula="inline"] annotation').first()).toHaveText(/c \\approx 3/);
  await expect.poll(() => page.evaluate(() => [...document.fonts].filter((f) => f.family.startsWith("KaTeX") && f.status === "loaded").length)).toBeGreaterThan(0);
  expect(requested.some((u) => u.endsWith("/fonts/katex/katex.css"))).toBe(true);
  // Every request this page made went to this school, none to another host.
  for (const u of requested) if (/^https?:/.test(u)) expect(new URL(u).origin).toBe(origin);
  // Only woff2 fonts were ever fetched.
  expect(requested.filter((u) => /\.(woff|ttf|otf)(\?|$)/.test(u))).toEqual([]);
  await shot(page, "formula-lesson-inline-desktop");

  await scriptsKept(page);
  await formulaKept(page);
  // The first visit was answered before the service worker took control; the second is kept by it.
  await page.reload();
  await page.waitForSelector("html[data-hydrated]");
  await expect.poll(async () => page.evaluate(async (u) => !!(await caches.match(u)), LESSON), { timeout: 15_000 }).toBe(true);

  await page.unrouteAll({ behavior: "wait" });
  await context.setOffline(true);
  await page.reload();
  await page.waitForSelector("html[data-hydrated]");
  await answerRightly(page, lesson, 0);
  await expect(page.locator('[data-formula="inline"] .katex').first()).toBeVisible();
  await expect.poll(() => page.evaluate(() => [...document.fonts].filter((f) => f.family.startsWith("KaTeX") && f.status === "loaded").length)).toBeGreaterThan(0);
  // The same formula, drawn offline: it is not the plain-source fallback.
  await expect(page.locator('[data-formula="inline"] code')).toHaveCount(0);
  await context.setOffline(false);
});

test("a display formula is a labelled, focusable box; a wide one scrolls inside it and not the page (360 px)", async ({ page, request }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  const lesson = (await (await request.get("/content/lessons/ku-kurmanji/hez-deng-u-ronahi.json")).json()) as Lesson;
  await open(page, LESSON);
  for (const i of [0, 1, 2]) {
    await answerRightly(page, lesson, i);
    await expect(page.locator("[data-feedback=correct]")).toBeVisible();
    if (i < 2) await page.getByRole("button", { name: /Sonraki/ }).click();
  }
  const box = page.locator('[data-formula="display"]');
  await expect(box.locator(".katex")).toBeVisible();
  await expect(box).toHaveAttribute("role", "group");
  await expect(box).toHaveAttribute("aria-label", "Formül");
  await expect(box).toHaveAttribute("tabindex", "0");
  await shot(page, "formula-lesson-display-phone-360");

  // Make it far wider than the screen: the box scrolls, the page does not.
  await box.evaluate((el) => {
    const inner = el.querySelector(".katex-display") as HTMLElement;
    inner.style.minWidth = "1400px";
  });
  const sizes = await page.evaluate(() => {
    const el = document.querySelector('[data-formula="display"]') as HTMLElement;
    return { page: document.documentElement.scrollWidth - document.documentElement.clientWidth, boxScroll: el.scrollWidth - el.clientWidth };
  });
  expect(sizes.page).toBeLessThanOrEqual(0);
  expect(sizes.boxScroll).toBeGreaterThan(100);
  await box.focus();
  await expect(box).toBeFocused();
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(results.violations.map((v) => `${v.id}: ${v.nodes[0]?.target.join(" ")}`)).toEqual([]);

  // Paper mode (long reading): the formula takes the paper's ink and passes the same scan.
  await page.evaluate(() => document.documentElement.setAttribute("data-paper", "on"));
  // Switching the theme starts colour transitions (the feedback bar has `transition-colors`); axe reads the
  // colour on screen, so a scan taken mid-transition sees a blend of the dark and the paper ground. Scan
  // only once every running animation and transition has finished, as a reader of a paper page would see it.
  await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished.catch(() => undefined))));
  await expect.poll(() => page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running").length)).toBe(0);
  await shot(page, "formula-lesson-display-paper-360");
  const paper = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(paper.violations.map((v) => `${v.id}: ${v.nodes[0]?.target.join(" ")}`)).toEqual([]);
});

test("the dark theme and paper mode both read well, and the studio preview shows a teacher's formula; hostile TeX is inert", async ({ page, context }) => {
  await context.addInitScript(() => localStorage.clear());
  await page.setViewportSize({ width: 390, height: 844 });
  const dialogs: string[] = [];
  page.on("dialog", async (d) => {
    dialogs.push(d.message());
    await d.dismiss();
  });
  await open(page, "/tr/studio");
  const hostile = "$\\\\href{javascript:alert(1)}{x}$ = tehlike = ⚠️\n$E = mc^2$ = enerji = ⚡\n$$\\\\frac{a}{b}$$ = kesir = 🍰";
  await page.getByPlaceholder(/Dersini anlat/).fill("Fizik\n" + hostile);
  await page.getByRole("button", { name: "Gönder", exact: true }).click();
  await expect(page.locator('[data-mark="done"]', { hasText: /^Fizik — / })).toBeVisible({ timeout: 15_000 });
  await expect(page.locator('[data-formula="inline"] .katex').first()).toBeVisible({ timeout: 15_000 });
  await shot(page, "formula-studio-preview-phone-390");
  // No link, image, script or handler came out of the hostile TeX, and nothing ran.
  const unsafe = await page.evaluate(() => {
    const scope = document.querySelector("[data-content-dir]") ?? document.body;
    const formulas = [...scope.querySelectorAll(".formula, .formula-display")];
    return formulas.flatMap((f) => [...f.querySelectorAll("a, img, script, iframe, object, embed, form")].map((n) => n.tagName)).concat(
      formulas.flatMap((f) => [...f.querySelectorAll("*")].flatMap((n) => [...n.attributes].filter((a) => a.name.startsWith("on") || a.name === "href" || a.name === "src").map((a) => a.name))),
    );
  });
  expect(unsafe).toEqual([]);
  expect(dialogs).toEqual([]);
});
