/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

/**
 * Fewer controls (docs/DECISIONS.md #74): the one Menu button in the top bar, its panel (language
 * selects, script select, profile, record, settings, charter, credits, the founders' attribution),
 * the footer on the entrance and /about only, the level-wide offline save, and the growing tools.
 */

async function open(page: Page, url: string) {
  await page.goto(url);
  await page.waitForSelector("html[data-hydrated]");
}

async function keyval<T>(page: Page, key: string): Promise<T | undefined> {
  return page.evaluate(
    (k) =>
      new Promise<unknown>((resolve) => {
        const req = indexedDB.open("keyval-store");
        req.onsuccess = () => {
          if (!req.result.objectStoreNames.contains("keyval")) return resolve(undefined);
          const get = req.result.transaction("keyval").objectStore("keyval").get(k);
          get.onsuccess = () => resolve(get.result);
          get.onerror = () => resolve(undefined);
        };
        req.onerror = () => resolve(undefined);
      }) as Promise<T | undefined>,
    key,
  );
}

async function putKeyval(page: Page, key: string, value: unknown) {
  await page.evaluate(
    ([k, v]) =>
      new Promise<void>((resolve, reject) => {
        const request = indexedDB.open("keyval-store");
        request.onupgradeneeded = () => request.result.createObjectStore("keyval");
        request.onsuccess = () => {
          const tx = request.result.transaction("keyval", "readwrite");
          tx.objectStore("keyval").put(v, k as string);
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
        };
        request.onerror = () => reject(request.error);
      }),
    [key, value] as const,
  );
}

const MENU = "[data-shell-menu]:visible";
const SHEET = "dialog[data-menu-sheet][open]";

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("the top bar holds the school's mark and one Menu button, and nothing else", async ({ page }) => {
    await open(page, "/tr/gate/learn");
    const visible = await page.locator("header.shell-top").locator("a[href], button, select, input").evaluateAll((all) =>
      all.filter((el) => {
        const box = el.getBoundingClientRect();
        const style = getComputedStyle(el);
        return box.width > 0 && box.height > 0 && style.visibility !== "hidden" && style.display !== "none";
      }).map((el) => el.tagName.toLowerCase() + (el.getAttribute("data-shell-menu") !== null ? ":menu" : "")),
    );
    expect(visible).toEqual(["a", "button:menu"]);
    await expect(page.locator("[data-shell-nav=bottom] a")).toHaveCount(5);
    await expect(page.locator(".shell-foot")).toHaveCount(0);
    // No row of language buttons anywhere in the frame any more.
    await expect(page.locator("[data-ui-locale]:not(option), [data-language-control]")).toHaveCount(0);
  });

  test("the Menu opens and closes: Escape, the close button and a tap outside; the focus goes in and comes back", async ({ page }) => {
    await open(page, "/tr/library");
    const button = page.locator(MENU);
    await expect(button).toHaveAttribute("aria-expanded", "false");
    const controls = await button.getAttribute("aria-controls");
    expect(controls).toBeTruthy();

    // Escape.
    await button.click();
    await expect(page.locator(SHEET)).toBeVisible();
    await expect(page.locator(SHEET)).toHaveAttribute("id", controls!);
    await expect(button).toHaveAttribute("aria-expanded", "true");
    expect(await page.evaluate(() => document.activeElement?.closest("dialog[data-menu-sheet]") !== null)).toBe(true);
    await page.keyboard.press("Escape");
    await expect(page.locator(SHEET)).toHaveCount(0);
    await expect(button).toHaveAttribute("aria-expanded", "false");
    await expect(button).toBeFocused();

    // The close button.
    await button.click();
    await page.locator("[data-menu-close]").click();
    await expect(page.locator(SHEET)).toHaveCount(0);
    await expect(button).toBeFocused();

    // A tap on the dimmed area above the sheet.
    await button.click();
    await expect(page.locator(SHEET)).toBeVisible();
    await page.mouse.click(195, 8);
    await expect(page.locator(SHEET)).toHaveCount(0);
    await expect(button).toBeFocused();
    await expect(button).toHaveAttribute("aria-expanded", "false");

    // A tap between two parts of the panel does not close it.
    await button.click();
    const box = (await page.locator("[data-menu-attribution]").boundingBox())!;
    await page.mouse.click(box.x + 4, box.y - 6);
    await expect(page.locator(SHEET)).toBeVisible();
  });

  test("the Menu works with the keyboard alone: Enter opens it, Tab stays inside, Enter on a link goes there", async ({ page }) => {
    await open(page, "/tr/library");
    await page.locator(MENU).focus();
    await page.keyboard.press("Enter");
    await expect(page.locator(SHEET)).toBeVisible();
    // The focus cycles inside the panel and never reaches the page behind it.
    for (let i = 0; i < 14; i++) {
      await page.keyboard.press("Tab");
      // Inside the panel, or nowhere (the browser's own bar): never on the page behind, which is inert.
      expect(await page.evaluate(() => document.activeElement === document.body || document.activeElement?.closest("dialog[data-menu-sheet]") !== null), `Tab ${i}`).toBe(true);
    }
    // Tab on to the settings link and follow it.
    let reached = false;
    for (let i = 0; i < 20 && !reached; i++) {
      await page.keyboard.press("Tab");
      reached = await page.evaluate(() => document.activeElement?.getAttribute("data-menu-link") === "settings");
    }
    expect(reached).toBe(true);
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/tr\/settings$/);
    await expect(page.locator(SHEET)).toHaveCount(0);
  });

  test("every control in the open Menu is at least 44 px tall and wide", async ({ page }) => {
    await open(page, "/tr/learn/ku-kurmanji");
    await expect(page.locator(MENU)).toBeVisible();
    const size = await page.locator(MENU).boundingBox();
    expect(size!.height).toBeGreaterThanOrEqual(44);
    expect(size!.width).toBeGreaterThanOrEqual(44);
    await page.locator(MENU).click();
    const small = await page.locator(SHEET).locator("a[href], button, select, input").evaluateAll((all) =>
      all
        .map((el) => ({ name: el.getAttribute("data-menu-link") ?? el.tagName.toLowerCase(), box: el.getBoundingClientRect() }))
        .filter(({ box }) => box.width > 0 && (box.height < 44 || box.width < 44))
        .map(({ name, box }) => `${name} ${Math.round(box.width)}x${Math.round(box.height)}`),
    );
    expect(small).toEqual([]);
  });

  test("right to left: the Menu button stands at the end, the panel reads right to left and fits the window", async ({ page }) => {
    for (const url of ["/ar/gate/learn", "/ku-sorani/library"]) {
      await open(page, url);
      await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
      const brand = (await page.locator("[data-shell-mark]").boundingBox())!;
      const button = (await page.locator(MENU).boundingBox())!;
      expect(brand.x, url).toBeGreaterThan(button.x); // the mark leads on the right, the Menu ends on the left
      await page.locator(MENU).click();
      const sheet = (await page.locator(SHEET).boundingBox())!;
      expect(sheet.x, url).toBeGreaterThanOrEqual(0);
      expect(sheet.x + sheet.width, url).toBeLessThanOrEqual(390.5);
      expect(await page.locator(SHEET).evaluate((el) => getComputedStyle(el).direction), url).toBe("rtl");
      // The links lead with their text on the right and the chevron at the end, turned the right way.
      const link = page.locator(`${SHEET} [data-menu-link=settings]`);
      const text = (await link.locator("span").first().boundingBox())!;
      const chev = (await link.locator("svg").boundingBox())!;
      expect(text.x, url).toBeGreaterThan(chev.x);
      expect(await link.locator("svg").evaluate((el) => getComputedStyle(el).transform), url).not.toBe("none");
      await page.keyboard.press("Escape");
      await expect(page.locator(MENU)).toBeFocused();
    }
  });

  test("the Menu does not animate: nothing moves, so reduced motion has nothing to reduce", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await open(page, "/tr/library");
    await page.locator(MENU).click();
    const motion = await page.locator(SHEET).evaluate((el) => {
      const style = getComputedStyle(el);
      return { animation: style.animationName, transition: style.transitionDuration };
    });
    expect(motion.animation).toBe("none");
    expect(Number.parseFloat(motion.transition)).toBe(0);
  });
});

test.describe("on a wide screen", () => {
  test.use({ viewport: { width: 1280, height: 900 } });
  test("the five gates stay in the top bar, with the one Menu button", async ({ page }) => {
    await open(page, "/tr/library");
    await expect(page.locator("[data-shell-nav=top] a")).toHaveCount(5);
    await expect(page.locator(MENU)).toBeVisible();
    await expect(page.locator(".shell-foot")).toHaveCount(0);
  });
});

test("the Menu's language select changes the screen language and keeps the page; settings use the same select", async ({ page }) => {
  await open(page, "/tr/library");
  await page.locator(MENU).click();
  await page.getByLabel("Ekran dili").selectOption("en");
  await expect(page).toHaveURL(/\/en\/library$/);
  await page.waitForSelector("html[lang=en]");
  expect(await page.evaluate(() => localStorage.getItem("kok-locale"))).toBe("en");

  // Settings: one select, no row of buttons; it changes the language too.
  await open(page, "/tr/settings");
  await expect(page.locator("main select[data-ui-language]")).toHaveCount(1);
  await expect(page.locator("main button[data-ui-locale]")).toHaveCount(0);
  await expect(page.locator("main select[data-ui-language] option")).toHaveCount(7);
  await expect(page.locator("main").getByLabel("Ekran dili")).toHaveValue("tr");
  await page.locator("main").getByLabel("Ekran dili").selectOption("ku-sorani");
  await expect(page).toHaveURL(/\/ku-sorani\/settings$/);
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
});

test("the script choice lives in the Menu and in settings, only where a language has two scripts, and keeps its storage", async ({ page }) => {
  await open(page, "/tr/learn/ku-kurmanji");
  // Not in the lesson list any more.
  await expect(page.getByRole("button", { name: "ئەبج" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Abc" })).toHaveCount(0);
  await page.locator(MENU).click();
  const select = page.locator(`${SHEET} select[data-script-select=ku-kurmanji]`);
  await expect(select).toHaveValue("primary");
  await select.selectOption("alt");
  await expect.poll(async () => (await keyval<{ scripts?: Record<string, string> }>(page, "settings"))?.scripts?.["ku-kurmanji"]).toBe("alt");
  await page.keyboard.press("Escape");
  // The list now shows the titles in the other script.
  await expect(page.locator("li[data-lesson-id=reng] .et").first()).toContainText("ڕەنگ");

  // Settings carry the same one control, with the same stored value.
  await open(page, "/tr/settings");
  await expect(page.locator("main select[data-script-select=ku-kurmanji]")).toHaveValue("alt");
  await page.locator("main select[data-script-select=ku-kurmanji]").selectOption("primary");
  await expect.poll(async () => (await keyval<{ scripts?: Record<string, string> }>(page, "settings"))?.scripts?.["ku-kurmanji"]).toBe("primary");
});

test("no script control where neither the learned nor the interface language has a second script", async ({ page }) => {
  await open(page, "/tr/learn/tr");
  await expect(page.locator("[data-script-select]")).toHaveCount(0);
  await page.locator(MENU).click();
  await expect(page.locator(`${SHEET} [data-script-select]`)).toHaveCount(0);
  await page.keyboard.press("Escape");
  // A Sorani interface has two scripts: the control shows even while another language is learned.
  await open(page, "/ku-sorani/learn/tr");
  await page.locator(MENU).click();
  await expect(page.locator(`${SHEET} select[data-script-select=ku-sorani]`)).toBeAttached();
});

test("the lesson list: no button on a lesson, one button per level, marks on the rows, partly and done states", async ({ page }) => {
  await open(page, "/tr/learn/ku-kurmanji");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect(page.locator("li[data-lesson-id] button, li[data-lesson-id] a")).toHaveCount(await page.locator("li[data-lesson-id]").count());
  await expect(page.locator("li[data-lesson-id] button")).toHaveCount(0);
  // A lesson row is one link.
  expect(await page.locator("li[data-lesson-id]").first().locator("a").count()).toBe(1);

  const levels = await page.locator("li[data-lesson-id]").evaluateAll((rows) => [...new Set(rows.map((r) => r.getAttribute("data-level")))].sort());
  expect(levels.length).toBeGreaterThan(0);
  await expect(page.locator("[data-offline-level]")).toHaveCount(levels.length);
  for (const level of levels) {
    await expect(page.locator(`[data-offline-level="${level}"] button`)).toHaveCount(1);
    await expect(page.locator(`[data-offline-level="${level}"]`)).toHaveAttribute("data-offline-state", "none");
  }
  // Nothing is saved yet: every row carries the "not saved" mark and none the "saved" one.
  await expect(page.locator("li[data-lesson-id] [data-saved-mark=saved]")).toHaveCount(0);
  await expect(page.locator("li[data-lesson-id] [data-saved-mark=unsaved]")).toHaveCount(await page.locator("li[data-lesson-id]").count());

  const level = levels[0];
  const section = page.locator(`[data-offline-level="${level}"]`);
  await section.getByRole("button", { name: "Bu seviyeyi çevrimdışı kullanım için kaydet" }).click();
  await expect(section).toHaveAttribute("data-offline-state", "done", { timeout: 90_000 });
  await expect(section.getByRole("status")).toContainText("çevrimdışı hazır");
  await expect(section.getByRole("button")).toHaveCount(0);
  const inLevel = page.locator(`li[data-lesson-id][data-level="${level}"]`);
  const count = await inLevel.count();
  await expect(inLevel.locator("[data-saved-mark=saved]")).toHaveCount(count);
  // Other levels are untouched.
  for (const other of levels.slice(1)) {
    await expect(page.locator(`[data-offline-level="${other}"]`)).toHaveAttribute("data-offline-state", "none");
    await expect(page.locator(`li[data-lesson-id][data-level="${other}"] [data-saved-mark=saved]`)).toHaveCount(0);
  }

  // The same store as before: one entry per lesson, language/id. Take one away: the level is partly saved.
  const stored = (await keyval<string[]>(page, "offline:lessons")) ?? [];
  expect(stored.length).toBeGreaterThanOrEqual(count);
  expect(stored.every((key) => /^[a-z-]+\/[a-z0-9-]+$/.test(key))).toBe(true);
  await putKeyval(page, "offline:lessons", stored.slice(1));
  await open(page, "/tr/learn/ku-kurmanji");
  const partly = page.locator(`[data-offline-level="${level}"]`);
  await expect(partly).toHaveAttribute("data-offline-state", "partly");
  await expect(partly.getByRole("button", { name: "Bu seviyenin kalanını çevrimdışı kullanım için kaydet" })).toBeEnabled();
  await partly.getByRole("button").click();
  await expect(partly).toHaveAttribute("data-offline-state", "done", { timeout: 90_000 });
});

test("the footer stands on the entrance and on /about and on no other page; the attribution is in the Menu everywhere", async ({ page }) => {
  for (const url of ["/tr", "/tr/about", "/ku-kurmanji", "/ar/about"]) {
    await open(page, url);
    const foot = page.locator(".shell-foot");
    await expect(foot, url).toHaveCount(1);
    await expect(foot.locator(".foot-credit"), url).toContainText("Esat Kaya & Ahmet Argiş");
    await expect(foot.locator(".foot-credit"), url).toContainText("AGPL-3.0-or-later");
    // The collective's signature stands under the founders' line, never in its place.
    const by = foot.locator("[data-by-collective]");
    await expect(by, url).toHaveAttribute("href", "https://imaginistan.org");
    await expect(by, url).toContainText("Imaginistan");
  }
  for (const url of ["/tr/gate/learn", "/tr/learn", "/tr/learn/ku-kurmanji", "/tr/library", "/tr/settings", "/tr/record", "/tr/diploma", "/tr/credits", "/ku-sorani/gate/make"]) {
    await open(page, url);
    await expect(page.locator(".shell-foot"), url).toHaveCount(0);
    await page.locator(MENU).click();
    const line = page.locator(`${SHEET} [data-menu-attribution]`);
    await expect(line, url).toBeVisible();
    await expect(line, url).toContainText("Esat Kaya & Ahmet Argiş");
    await expect(line, url).toContainText("AGPL-3.0-or-later");
    await page.keyboard.press("Escape");
  }
  // On a phone the entrance's footer is under the band and the founders' line is on it.
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, "/tr");
  await page.locator(".shell-foot").scrollIntoViewIfNeeded();
  await expect(page.locator(".shell-foot .foot-credit")).toBeVisible();
});

test("the Menu leads to the record, settings, the charter and, where translated, the credits", async ({ page }) => {
  await open(page, "/tr/library");
  await page.locator(MENU).click();
  await expect(page.locator(`${SHEET} [data-menu-link=record]`)).toHaveAttribute("href", "/tr/record");
  await expect(page.locator(`${SHEET} [data-menu-link=settings]`)).toHaveAttribute("href", "/tr/settings");
  await expect(page.locator(`${SHEET} [data-menu-link=charter]`)).toHaveAttribute("href", "/tr/about");
  await expect(page.locator(`${SHEET} [data-menu-link=credits]`)).toHaveAttribute("href", "/tr/credits");
  await page.locator(`${SHEET} [data-menu-link=charter]`).click();
  await expect(page).toHaveURL(/\/tr\/about$/);
});

test("the Make gate marks the game maker and the media studio as growing, and the lab not", async ({ page }) => {
  await open(page, "/tr/gate/make");
  await expect(page.locator('[data-place="/game-maker"] [data-growing-place]')).toContainText("Büyüyor");
  await expect(page.locator('[data-place="/media-studio"] [data-growing-place]')).toContainText("Büyüyor");
  await expect(page.locator('[data-place="/lab"] [data-growing-place]')).toHaveCount(0);
  await expect(page.locator("[data-growing-place]")).toHaveCount(2);
});

test("the open Menu, the settings and the lesson list pass the accessibility scan", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const url of ["/tr/library", "/ar/gate/make", "/ku-sorani/settings", "/ku-kurmanji/learn/ku-kurmanji"]) {
    await open(page, url);
    const scan = async () => {
      const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      return results.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${url} ${v.id}: ${v.nodes[0]?.target.join(" ")}`);
    };
    expect(await scan()).toEqual([]);
    await page.locator(MENU).click();
    await page.waitForTimeout(300);
    expect(await scan()).toEqual([]);
  }
});
