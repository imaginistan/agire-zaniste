/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { expect, test, type Page } from "@playwright/test";
import { expectNoForeignInterfaceText } from "./foreign-text";
import { scriptsKept } from "./offline";

/**
 * The Kök shell (docs/DECISIONS.md #68): one frame for every page, the five gates as the only
 * navigation, a way back from everywhere, one interface without ages.
 */

async function open(page: Page, url: string) {
  await page.goto(url);
  await page.waitForSelector("html[data-hydrated]");
}

const GATES = ["learn", "make", "share", "teach", "develop"] as const;

/** The entrance's state: are the tree canvases drawn, and where do the five gates stand? */
async function entrance(page: Page) {
  return page.evaluate(() => {
    const gates = [...document.querySelectorAll<HTMLElement>(".stage .gate")].map((g) => {
      const r = g.getBoundingClientRect();
      return `${Math.round(r.left)},${Math.round(r.top)}`;
    });
    const sky = document.querySelectorAll<HTMLCanvasElement>(".stage canvas")[0];
    const centre = sky && sky.width ? sky.getContext("2d")!.getImageData(Math.floor(sky.width / 2), Math.floor(sky.height / 2), 1, 1).data[3] : 0;
    return { gates, centre };
  });
}

async function expectTreeDrawn(page: Page) {
  await expect.poll(async () => (await entrance(page)).centre, { timeout: 10_000 }).toBeGreaterThan(0);
  const { gates } = await entrance(page);
  expect(gates).toHaveLength(5);
  expect(new Set(gates).size).toBe(5);
  expect(gates).not.toContain("0,0");
}

for (const locale of ["tr", "ku-kurmanji"] as const) {
  test(`${locale}: every gate opens from the entrance, every place opens, and the mark leads back`, async ({ page }) => {
    test.setTimeout(180_000);
    for (const gate of GATES) {
      await open(page, `/${locale}`);
      await page.locator(`.stage .gate[href="/${locale}/gate/${gate}"]`).click();
      await expect(page).toHaveURL(new RegExp(`/${locale}/gate/${gate}$`));
      await page.waitForSelector("html[data-hydrated]");
      await expect(page.locator("main h1")).toBeVisible();
      await expect(page.locator(`[data-trail-gate=${gate}]`)).toHaveAttribute("aria-current", "page");
      const places = await page.locator("main [data-place] a").evaluateAll((links) => links.map((a) => a.getAttribute("href")!));
      expect(places.length).toBeGreaterThan(0);
      for (const href of places) {
        const response = await page.goto(href);
        expect(response?.status(), href).toBeLessThan(400);
        await page.waitForSelector("html[data-hydrated]");
        // A place shows which gate it belongs to, and the trail leads back to it.
        await expect(page.locator(`[data-trail-gate=${gate}]`), href).toBeVisible();
        await page.locator(`[data-trail-gate=${gate}]`).click();
        await expect(page).toHaveURL(new RegExp(`/${locale}/gate/${gate}$`));
        // The address changes before the gate page has finished arriving; the next page.goto must not
        // cut that navigation short (Firefox reports NS_BINDING_ABORTED), so wait for the gate itself.
        await expect(page.locator(`[data-trail-gate=${gate}]`)).toHaveAttribute("aria-current", "page");
        await expect(page.locator("main [data-place]").first()).toBeVisible();
        await page.waitForLoadState("load");
      }
      await page.waitForSelector("html[data-hydrated]");
      await page.locator("[data-shell-mark]").click();
      await expect(page).toHaveURL(new RegExp(`/${locale}$`));
      await expect(page.locator(".kok-home")).toBeVisible();
    }
  });
}

test("the entrance draws again after Back, after the mark and after the list view", async ({ page }) => {
  await open(page, "/tr");
  await expectTreeDrawn(page);
  await page.locator(".stage .gate").nth(1).click();
  await expect(page).toHaveURL(/\/tr\/gate\/make$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/tr$/);
  await expectTreeDrawn(page);

  await page.locator(".stage .gate").nth(0).click();
  await expect(page).toHaveURL(/\/tr\/gate\/learn$/);
  await page.locator("[data-shell-mark]").click();
  await expect(page).toHaveURL(/\/tr$/);
  await expectTreeDrawn(page);

  await page.locator(".band-foot .linkbtn").click();
  await page.locator(".hm-list a").nth(2).click();
  await expect(page).toHaveURL(/\/tr\/gate\/share$/);
  await page.goBack();
  await page.locator(".band-foot .linkbtn").click();
  await expectTreeDrawn(page);
});

test("no page asks for an age or names one in its frame", async ({ page }) => {
  const pages = ["/tr", "/tr/learn", "/tr/learn/ku-kurmanji", "/tr/settings", "/tr/academy", "/tr/ai", "/tr/diploma", "/tr/gate/learn", "/tr/library", "/en/learn/ku-kurmanji", "/en/settings", "/ku-kurmanji/learn/ku-kurmanji"];
  for (const url of pages) {
    await open(page, url);
    await expect(page.locator("[data-age-question], [data-age-choice], [data-age-card], [data-tier]"), url).toHaveCount(0);
    const text = await page.locator("body").innerText();
    expect(text, url).not.toMatch(/Kaç yaşındasın|How old are you|Who is learning here|Burada kim öğreniyor|Öğrenenin yaşı|Learner's age|Kıvılcım|Işığın yolu|\b3–6 (yaş|years|sal)|\b7–10 (yaş|years|sal)|\b11–15 (yaş|years|sal)|16 yaş|aged 16/);
  }
});

test("the Kurmanji shell shows no English or Turkish interface text", async ({ page }) => {
  for (const url of ["/ku-kurmanji/gate/learn", "/ku-kurmanji/gate/make", "/ku-kurmanji/gate/share", "/ku-kurmanji/gate/teach", "/ku-kurmanji/gate/develop", "/ku-kurmanji/learn", "/ku-kurmanji/learn/ku-kurmanji", "/ku-kurmanji/settings"]) {
    await open(page, url);
    await expectNoForeignInterfaceText(page);
  }
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 } });
  test("the gates are a bottom bar and the top bar is quiet", async ({ page }) => {
    await open(page, "/tr/library");
    await expect(page.locator("[data-shell-nav=bottom]")).toBeVisible();
    await expect(page.locator("[data-shell-nav=top]")).toBeHidden();
    await expect(page.locator("[data-shell-nav=bottom] a")).toHaveCount(5);
    await expect(page.locator("[data-shell-nav=bottom] a[data-gate=learn]")).toHaveAttribute("aria-current", "location");
    // An inner page has no footer (docs/DECISIONS.md #74); the end of the page is never hidden under the bar.
    await expect(page.locator(".shell-foot")).toHaveCount(0);
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    const barTop = (await page.locator("[data-shell-nav=bottom]").boundingBox())!.y;
    const mainBottom = await page.locator("main").evaluate((el) => el.getBoundingClientRect().bottom);
    expect(mainBottom).toBeLessThanOrEqual(barTop + 1);
  });

  for (const [locale, height] of [["tr", 600], ["ku-sorani", 800]] as const) {
    test(`the menu stands inside the window (${locale}, ${height}px)`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height });
      for (const url of [`/${locale}`, `/${locale}/library`]) {
        await open(page, url);
        await page.locator("[data-shell-menu]:visible").first().click();
        const box = await page.locator("dialog[data-menu-sheet][open]").boundingBox();
        expect(box, url).not.toBeNull();
        expect(box!.x).toBeGreaterThanOrEqual(0);
        expect(box!.y).toBeGreaterThanOrEqual(0);
        expect(box!.x + box!.width).toBeLessThanOrEqual(390 + 0.5);
        expect(box!.y + box!.height).toBeLessThanOrEqual(height + 0.5);
        await page.keyboard.press("Escape");
        await expect(page.locator("dialog[data-menu-sheet][open]")).toHaveCount(0);
      }
    });
  }
});

test.describe("on a wide screen", () => {
  test.use({ viewport: { width: 1280, height: 900 } });
  test("the gates are text links in the top bar and the current gate is marked", async ({ page }) => {
    await open(page, "/tr/record");
    await expect(page.locator("[data-shell-nav=top]")).toBeVisible();
    await expect(page.locator("[data-shell-nav=bottom]")).toBeHidden();
    await expect(page.locator("[data-shell-nav=top] a[data-gate=share]")).toHaveAttribute("aria-current", "location");
    await expect(page.locator("[data-shell-nav=top] a[aria-current]")).toHaveCount(1);
    await page.locator("[data-shell-nav=top] a[data-gate=develop]").click();
    await expect(page).toHaveURL(/\/tr\/gate\/develop$/);
    await expect(page.locator("main [data-place='/translate'] a")).toBeVisible();
  });

  for (const locale of ["tr", "ar"] as const) {
    test(`the menu stands inside the window (${locale})`, async ({ page }) => {
      for (const url of [`/${locale}`, `/${locale}/library`]) {
        await open(page, url);
        await page.locator("[data-shell-menu]:visible").first().click();
        const box = (await page.locator("dialog[data-menu-sheet][open]").boundingBox())!;
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.y).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(1280);
        expect(box.y + box.height).toBeLessThanOrEqual(900);
      }
    });
  }

  test("a growing language keeps the entrance band readable", async ({ page }) => {
    await open(page, "/ku-sorani");
    const width = await page.locator(".rs-t").evaluate((el) => el.getBoundingClientRect().width);
    expect(width).toBeGreaterThan(200);
    await expect(page.locator("[data-growing]")).toBeVisible();
  });
});

test("the bare address follows the browser language; a lost page leads home in its own language", async ({ browser }) => {
  // A first visit at "/" meets the language entrance (entrance.spec.ts) with the browser's language
  // highlighted; the page under it is that language's tree.
  const turkish = await browser.newContext({ locale: "tr-TR", extraHTTPHeaders: { "Accept-Language": "tr-TR,tr;q=0.9" } });
  const page = await turkish.newPage();
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "tr");
  await expect(page.locator('[data-entrance] .ln-b[data-locale="tr"]')).toBeFocused();
  expect((await turkish.cookies()).length).toBe(0);
  await page.goto("/tr/no/such/page");
  await expect(page.getByRole("button", { name: "Başlangıç sayfasına git" })).toHaveAttribute("href", "/tr");
  await turkish.close();
  const other = await browser.newContext({ locale: "de-DE", extraHTTPHeaders: { "Accept-Language": "de-DE" } });
  const second = await other.newPage();
  await second.goto("/");
  await expect(second.locator("html")).toHaveAttribute("lang", "kmr");
  await expect(second.locator('[data-entrance] .ln-b[data-locale="ku-kurmanji"]')).toBeFocused();
  await other.close();
});

test("search says how much it found, finds places and languages, and keeps the focus", async ({ page }) => {
  await open(page, "/tr");
  const input = page.locator("#kok-q");
  await input.fill("e");
  await expect(page.locator(".res-status")).toContainText(/sonuçtan ilk 12 tanesi/);
  await expect(page.locator(".hm-results li")).toHaveCount(12);
  await input.fill("Dersler");
  await expect(page.locator(".hm-results a[href='/tr/learn']")).toBeVisible();
  await input.fill("Soranî");
  await expect(page.locator(".hm-results a[href='/tr/learn/ku-sorani']")).toBeVisible();
  await page.locator(".q-clear").click();
  await expect(input).toBeFocused();
  await expect(input).toHaveValue("");
});

test("skip link and focus: the gates on the entrance, the heading after a move", async ({ page }) => {
  await open(page, "/tr");
  await expect(page.locator("[data-skip-link]")).toHaveAttribute("href", "#kok-gates");
  await page.locator(".stage .gate[href='/tr/gate/teach']").click();
  await expect(page).toHaveURL(/\/tr\/gate\/teach$/);
  await expect(page.locator("main h1")).toBeFocused();
  await expect(page.locator("[data-skip-link]")).toHaveAttribute("href", "#main");
});

test("the lessons place never leads back to the entrance: a first visitor chooses a language", async ({ page }) => {
  await open(page, "/tr/gate/learn");
  await expect(page.locator("main [data-place=lessons] a")).toHaveAttribute("href", "/tr/learn");
  await page.locator("main [data-place=lessons] a").click();
  await expect(page).toHaveURL(/\/tr\/learn$/);
  await page.locator("[data-learn-language=ku-kurmanji] a").click();
  await expect(page).toHaveURL(/\/tr\/learn\/ku-kurmanji$/);
  await expect(page.locator("[data-language-lessons=ku-kurmanji]")).toBeVisible();
});

test.describe("pages outside a language", () => {
  test.use({ locale: "tr-TR" });
  test("/verify and /offline speak the browser's language, wear the Kök mark and lead back to the school", async ({ page }) => {
    for (const url of ["/verify", "/offline"]) {
      await page.goto(url);
      await expect(page.locator("html")).toHaveAttribute("lang", "tr");
      await expect(page.locator("[data-bare-home]")).toHaveAttribute("href", "/tr");
      await expect(page.locator("[data-kok-mark]").first()).toBeVisible();
    }
  });
});

test("offline, a visited gate opens and an unvisited one shows the offline page with a way back", async ({ page, context }) => {
  // Gate pages are not kept ahead of a visit: that would need a change to the Charter allow-list,
  // which only the founders can approve (docs/DECISIONS.md #68). What was seen opens again; what
  // was not says so kindly instead of crashing.
  await open(page, "/tr");
  await scriptsKept(page);
  await open(page, "/tr/gate/learn");
  await scriptsKept(page);
  await expect.poll(async () => page.evaluate(async () => !!(await caches.match("/tr/gate/learn"))), { timeout: 20_000 }).toBe(true);
  await context.setOffline(true);

  await page.goto("/tr/gate/learn");
  await page.waitForSelector("html[data-hydrated]");
  await expect(page.locator("main h1")).toBeVisible();
  await expect(page.getByText("Bir sorun oluştu")).toHaveCount(0);

  await page.goto("/tr/gate/develop");
  // The offline page, never the crash screen, and a way back. Where its own scripts were kept it
  // speaks the address's language (Chromium keeps the shared ones); where they were not, the page
  // still stands as it was served, in the school's default language, with its way home.
  const offline = page.locator("[data-offline-view]");
  await expect(offline).toBeVisible();
  await expect(page.locator("[data-crash]")).toHaveCount(0);
  await expect(offline.locator("a[href^='/']").first()).toBeVisible();
  await context.setOffline(false);
});
