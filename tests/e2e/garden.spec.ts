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

/** Answers the word on screen, rightly or wrongly, and moves on. */
async function answer(page: Page, rightly: boolean) {
  const id = await page.locator("[data-garden-word]").getAttribute("data-garden-word");
  const choice = rightly ? page.locator(`[data-choice="${id}"]`) : page.locator(`[data-choice]:not([data-choice="${id}"])`).first();
  await choice.click();
  return id!;
}

test("a child plants the first seeds, the garden rests, and it is still there after a reload", async ({ page }) => {
  await open(page, "/tr/garden/ku-kurmanji");
  await page.getByRole("button", { name: "İlk tohumları ek" }).click();

  const planted: string[] = [];
  for (let i = 0; i < 3; i++) {
    await expect(page.getByText(`${i + 1} / 3`)).toBeVisible();
    planted.push(await answer(page, true));
    await expect(page.getByText("Büyüdü!")).toBeVisible();
    await page.getByRole("button", { name: "Sonraki" }).click();
  }
  await expect(page.getByText("Bugünlük bu kadar. Bahçen sulandı.")).toBeVisible();
  await page.getByRole("button", { name: "Bahçeye dön" }).click();

  await expect(page.getByText("3 kelime ekili")).toBeVisible();
  for (const id of planted) await expect(page.locator(`[data-plant="${id}"]`)).toHaveAttribute("data-stage", "sprout");
  await expect(page.getByText("Bahçe bugünlük doydu. Yarın yine gel.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Bahçeyi sula" })).toHaveCount(0);

  await open(page, "/tr/garden/ku-kurmanji");
  await expect(page.locator("[data-plant]")).toHaveCount(3);
  // Another language has its own garden.
  await open(page, "/tr/garden/ku-sorani");
  await expect(page.locator("[data-plant]")).toHaveCount(0);
});

test("a forgotten word falls asleep and is not taken away", async ({ page }) => {
  await open(page, "/tr/garden/ku-kurmanji");
  await page.getByRole("button", { name: "İlk tohumları ek" }).click();
  const missed = await answer(page, false);
  await expect(page.getByText("Uykuya daldı. Yarın uyanır.")).toBeVisible();
  await page.getByRole("button", { name: "Sonraki" }).click();
  await answer(page, true);
  await page.getByRole("button", { name: "Sonraki" }).click();
  await answer(page, true);
  await page.getByRole("button", { name: "Sonraki" }).click();
  await page.getByRole("button", { name: "Bahçeye dön" }).click();

  await expect(page.locator("[data-plant]")).toHaveCount(3);
  await expect(page.locator(`[data-plant="${missed}"]`)).toHaveAttribute("data-stage", "seed");
  await expect(page.locator(`[data-plant="${missed}"]`)).toHaveAttribute("aria-label", /tohum, uyuyor/);
});

test("a thirsty plant can be watered and grows", async ({ page }) => {
  await open(page, "/tr/garden/ku-kurmanji");
  // A garden planted three days ago: one sprout is thirsty today.
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const day = Math.floor(Date.UTC(new Date().getFullYear(), new Date().getMonth(), new Date().getDate()) / 86_400_000);
        const openDb = indexedDB.open("keyval-store");
        openDb.onupgradeneeded = () => openDb.result.createObjectStore("keyval");
        openDb.onsuccess = () => {
          const tx = openDb.result.transaction("keyval", "readwrite");
          tx.objectStore("keyval").put({ red: { stage: 1, due: day - 1, planted: day - 3, asleep: false } }, "garden:ku-kurmanji");
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
        };
        openDb.onerror = () => reject(openDb.error);
      }),
  );
  await open(page, "/tr/garden/ku-kurmanji");
  await expect(page.locator('[data-plant="red"]')).toHaveAttribute("aria-label", /filiz, susamış/);
  await page.getByRole("button", { name: "Bahçeyi sula" }).click();
  await expect(page.locator("[data-garden-word]")).toHaveAttribute("data-garden-word", "red");
  await answer(page, true);
  await expect(page.getByText("Büyüdü!")).toBeVisible();
});

test("with the clock moved: a word answered 'forgot' comes back before one answered 'remembered'", async ({ page }) => {
  const at = (day: number) => new Date(2026, 10, 10 + day, 12, 0, 0);
  await page.clock.setFixedTime(at(0));
  await open(page, "/tr/garden/ku-kurmanji");
  await page.getByRole("button", { name: "İlk tohumları ek" }).click();

  // Day 0: the first word is forgotten, the other two are remembered.
  const forgot = await answer(page, false);
  await page.getByRole("button", { name: "Sonraki" }).click();
  const remembered = [await answer(page, true)];
  await page.getByRole("button", { name: "Sonraki" }).click();
  remembered.push(await answer(page, true));
  await page.getByRole("button", { name: "Sonraki" }).click();
  await page.getByRole("button", { name: "Bahçeye dön" }).click();

  // Day 1: only the forgotten word is thirsty; the remembered ones are still resting.
  await page.clock.setFixedTime(at(1));
  await open(page, "/tr/garden/ku-kurmanji");
  await page.getByRole("button", { name: "Bahçeyi sula" }).click();
  const round: string[] = [];
  while (!(await page.getByText("Bugünlük bu kadar. Bahçen sulandı.").isVisible())) {
    round.push(await answer(page, true));
    await page.getByRole("button", { name: "Sonraki" }).click();
  }
  expect(round[0]).toBe(forgot);
  for (const id of remembered) expect(round).not.toContain(id);

  // Day 3: the remembered words have waited long enough and are thirsty too.
  await page.clock.setFixedTime(at(3));
  await page.getByRole("button", { name: "Bahçeye dön" }).click();
  await open(page, "/tr/garden/ku-kurmanji");
  for (const id of remembered) await expect(page.locator(`[data-plant="${id}"]`)).toHaveAttribute("aria-label", /susamış/);
});
