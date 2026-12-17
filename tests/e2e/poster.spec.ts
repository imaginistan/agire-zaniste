/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

async function open(page: Page, url: string) {
  await page.goto(url);
  await page.waitForSelector("html[data-hydrated]");
}

/** Plants a garden on this device: `flowers` words have flowered, the rest are sprouts. */
async function plantGarden(page: Page, language: string, stages: Record<string, number>) {
  await page.evaluate(
    ({ language, stages }) =>
      new Promise<void>((resolve, reject) => {
        const day = Math.floor(Date.UTC(new Date().getFullYear(), new Date().getMonth(), new Date().getDate()) / 86_400_000);
        const garden = Object.fromEntries(Object.entries(stages).map(([id, stage]) => [id, { stage, due: day + 5, planted: day - 20, asleep: false }]));
        const openDb = indexedDB.open("keyval-store");
        openDb.onupgradeneeded = () => openDb.result.createObjectStore("keyval");
        openDb.onsuccess = () => {
          const tx = openDb.result.transaction("keyval", "readwrite");
          tx.objectStore("keyval").put(garden, `garden:${language}`);
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
        };
        openDb.onerror = () => reject(openDb.error);
      }),
    { language, stages },
  );
}

const item = (page: Page, n: number) => page.locator(`[data-poster-item="i${n}"]`);

test("without three flowers the workshop waits for the garden", async ({ page }) => {
  await open(page, "/tr/poster/ku-kurmanji");
  await plantGarden(page, "ku-kurmanji", { red: 2, blue: 1, cat: 4 });
  await open(page, "/tr/poster/ku-kurmanji");
  await expect(page.getByText("Bahçende üç kelime çiçek açınca poster yapabilirsin.")).toBeVisible();
  await open(page, "/tr/garden/ku-kurmanji");
  await expect(page.locator("[data-poster-invite]")).toHaveCount(0);
});

test("a child makes a poster with buttons only, seals it, finds it in the exhibit and saves a PNG", async ({ page }) => {
  await open(page, "/tr/poster/ku-kurmanji");
  await plantGarden(page, "ku-kurmanji", { red: 2, blue: 3, cat: 4, dog: 1 });

  // The garden invites; a whole constellation is not needed for the plain button.
  await open(page, "/tr/garden/ku-kurmanji");
  await page.getByRole("link", { name: "Poster yap" }).click();
  await page.waitForSelector('[data-poster="editing"]');

  // Only flowering words are on the rack: the sprout (dog, "kûçik") is not.
  await expect(page.locator("[data-poster-rack] li")).toHaveCount(3);
  await expect(page.getByRole("button", { name: "kûçik kelimesini tuvale koy" })).toHaveCount(0);

  await page.getByRole("button", { name: "sor kelimesini tuvale koy" }).click();
  await page.getByRole("button", { name: "pisîk resmini tuvale koy" }).click();
  await expect(item(page, 1)).toBeVisible();
  await expect(item(page, 2)).toBeVisible();
  await expect(page.locator("[data-poster-items] li")).toHaveText(["1sor", "2pisîk (resim)"]);

  // The picture was chosen last; move it, turn it, make it bigger.
  await page.getByRole("button", { name: "Aşağı", exact: true }).click();
  await page.getByRole("button", { name: "Sağa döndür" }).click();
  await page.getByRole("button", { name: "Büyüt" }).click();
  await expect(item(page, 2)).toHaveAttribute("transform", "translate(180 136) rotate(15)");

  // Choose the word from the list and colour it; repeat it once.
  await page.locator("[data-poster-items] button").first().click();
  await page.getByRole("button", { name: "Safran" }).click();
  await expect(page.getByRole("button", { name: "Safran" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Yinele" }).click();
  await expect(page.locator("[data-poster-items] li")).toHaveCount(3);
  await page.getByRole("button", { name: "Kâğıt" }).click();
  await expect(page.locator("svg[data-poster-ground]").first()).toHaveAttribute("data-poster-ground", "wool");

  await page.getByRole("button", { name: "Bitir ve imzala" }).click();
  await expect(page.getByText("Posterin ışık imzasını aldı.")).toBeVisible();
  await expect(page.getByRole("img", { name: "Posterin ışık imzası" })).toBeVisible();

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Resim olarak kaydet (PNG)" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/^poster-[0-9a-f]{8}\.png$/);
  const bytes = readFileSync(await file.path());
  expect([...bytes.subarray(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
  // 360 × 600 canvas units at 3× scale.
  expect(bytes.readUInt32BE(16)).toBe(1080);
  expect(bytes.readUInt32BE(20)).toBe(1800);

  // The workshop's exhibit (Tezgâh) shows it and opens it again, sealed.
  await open(page, "/tr/media-studio");
  await expect(page.locator("[data-poster-exhibit] li")).toHaveCount(1);
  await page.locator("[data-poster-exhibit] a").first().click();
  await expect(page.getByText("Posterin ışık imzasını aldı.")).toBeVisible();
  await expect(page.locator('[data-poster="sealed"] svg[data-poster-ground]').first().locator("[data-poster-item]")).toHaveCount(3);
});

test("items can be dragged on the canvas, and stay on it", async ({ page }) => {
  await open(page, "/tr/poster/ku-kurmanji");
  await plantGarden(page, "ku-kurmanji", { red: 2, blue: 3, cat: 4 });
  await open(page, "/tr/poster/ku-kurmanji");
  await page.getByRole("button", { name: "şîn kelimesini tuvale koy" }).click();

  const canvas = page.locator("svg[data-poster-ground]").first();
  await canvas.scrollIntoViewIfNeeded();
  await page.evaluate(() => window.scrollTo({ top: 0 }));
  const box = (await canvas.boundingBox())!;
  const scale = box.width / 360;
  const start = { x: box.x + 180 * scale, y: box.y + 72 * scale };
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x - 60 * scale, start.y + 200 * scale, { steps: 8 });
  await page.mouse.up();
  await expectAt(page, 120, 272);

  // Dragged past the bottom-left corner, it stops at the edge of the canvas. The pointer stays
  // inside the window: browsers disagree about pointers that leave it. The grab starts from where
  // the item really is, and is tried again if a browser was still settling its scroll. The button
  // goes down only when the item itself is under the pointer: a press that misses it would land on
  // whatever is there (the bottom bar sits just below) and could leave the page.
  await expect(async () => {
    await page.evaluate(() => {
      const rect = document.querySelector("svg[data-poster-ground]")?.getBoundingClientRect();
      if (rect) window.scrollBy({ top: rect.bottom - (window.innerHeight - 80), behavior: "instant" });
    });
    const moved = (await canvas.boundingBox())!;
    const at = /translate\((-?[\d.]+) (-?[\d.]+)\)/.exec((await item(page, 1).getAttribute("transform")) ?? "")!;
    const grip = { x: moved.x + Number(at[1]) * scale, y: moved.y + Number(at[2]) * scale };
    const onItem = await page.evaluate(({ x, y }) => !!document.elementFromPoint(x, y)?.closest('[data-poster-item="i1"]'), grip);
    expect(onItem, "the item is under the pointer").toBe(true);
    await page.mouse.move(grip.x, grip.y);
    await page.mouse.down();
    await page.mouse.move(Math.max(1, moved.x - 40), moved.y + moved.height + 40, { steps: 6 });
    await page.mouse.up();
    await expectAt(page, 0, 480);
  }).toPass({ timeout: 30_000 });
});

/** The item sits at (x, y) on the 360×480 canvas; touch maths may round a pixel either way. */
async function expectAt(page: Page, x: number, y: number) {
  await expect
    .poll(async () => {
      const transform = (await item(page, 1).getAttribute("transform")) ?? "";
      const match = /translate\((-?[\d.]+) (-?[\d.]+)\) rotate\(0\)/.exec(transform);
      return match ? Math.abs(Number(match[1]) - x) <= 2 && Math.abs(Number(match[2]) - y) <= 2 : transform;
    })
    .toBe(true);
}

/** The same rules as tests/e2e/a11y.spec.ts, on the workshop's editing and sealed views. */
async function seriousProblems(page: Page): Promise<string[]> {
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  return results.violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => `${v.id} (${v.impact}): ${v.nodes.length}× — ${v.nodes[0]?.target.join(" ")} — ${v.help}`);
}

test("the editing and sealed views have no serious accessibility problems, in Sorani too", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, "/ku-sorani/poster/ku-sorani");
  await plantGarden(page, "ku-sorani", { red: 2, blue: 3, cat: 4 });
  await open(page, "/ku-sorani/poster/ku-sorani");
  await page.locator("[data-poster-rack] li button").first().click();
  await page.locator("[data-poster-rack] li button").nth(3).click();
  expect(await seriousProblems(page)).toEqual([]);
  await page.locator('[data-poster="editing"] > button').last().click();
  await page.waitForSelector('[data-poster="sealed"]');
  expect(await seriousProblems(page)).toEqual([]);
});
