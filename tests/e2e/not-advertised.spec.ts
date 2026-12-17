/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { expect, test, type Page } from "@playwright/test";

/**
 * "Not advertised until translated" (docs/DECISIONS.md): the translator's workbench, and the
 * OpenRouter / Another address choices in the helper settings, have their words in the three
 * complete languages (English, Kurmanji, Turkish). In the four growing interface languages the
 * existing screens must not link to the workbench; the workbench itself still opens by direct
 * address. The own-account choices are not offered in any language yet (OWN_ACCOUNT_OFFERED), so
 * the settings card is the three-choice card it was everywhere. Nothing leaves the device.
 */

const WAITING = ["ku-sorani", "ku-zazaki", "ar", "fa"] as const;
const TRANSLATED = ["en", "tr", "ku-kurmanji"] as const;
// The own-account words are translated in Kurmanji, but the choices are not offered anywhere yet.
const NOT_OFFERED = [...WAITING, "ku-kurmanji"] as const;
const SCREENS = ["", "/diploma", "/settings", "/studio", "/library", "/academy"];
// The words this branch added to the settings card, as they read in English.
const NEW_CARD_WORDS = ["OpenRouter", "Another address", "my own account", "Any OpenAI-compatible address"];

async function open(page: Page, url: string) {
  await page.goto(url);
  await page.waitForSelector("html[data-hydrated]");
}

const seedSettings = (page: Page, localAi?: Record<string, unknown>) =>
  page.evaluate(
    (ai) =>
      new Promise<void>((resolve, reject) => {
        const openDb = indexedDB.open("keyval-store");
        openDb.onupgradeneeded = () => openDb.result.createObjectStore("keyval");
        openDb.onsuccess = () => {
          const tx = openDb.result.transaction("keyval", "readwrite");
          tx.objectStore("keyval").put({ teacherMode: true, contributorName: "", learnerName: "", scripts: {}, ...(ai ? { localAi: ai } : {}) }, "settings");
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
        };
        openDb.onerror = () => reject(openDb.error);
      }),
    localAi ?? null,
  );

test("no existing screen links to the workbench in a language that has not translated it; the three complete languages do", async ({ page }) => {
  for (const locale of [...WAITING, ...TRANSLATED]) {
    for (const screen of SCREENS) {
      await open(page, `/${locale}${screen}`);
      const links = await page.locator(`a[href="/${locale}/translate"]`).count();
      const wanted = (TRANSLATED as readonly string[]).includes(locale) && (screen === "/studio" || screen === "/library");
      expect([locale, screen, links > 0]).toEqual([locale, screen, wanted]);
    }
  }
});

test("the workbench still opens by direct address in a language waiting for its translation", async ({ page }) => {
  const response = await page.goto("/ku-sorani/translate");
  expect(response?.status()).toBe(200);
  await page.waitForSelector("html[data-hydrated]");
  await expect(page.locator("main")).toBeVisible();
});

test("the helper settings card keeps its three choices where the account words are not translated", async ({ page }) => {
  await open(page, "/en");
  await seedSettings(page);
  for (const locale of NOT_OFFERED) {
    await open(page, `/${locale}/settings`);
    const choices = page.locator("[data-ai-choices]");
    await expect(choices).toBeVisible();
    await expect(choices.locator("input[type=radio]")).toHaveCount(3);
    await expect(choices.locator("[data-choice]")).toHaveCount(3);
    for (const choice of ["off", "local", "webllm"]) await expect(choices.locator(`[data-choice="${choice}"]`)).toHaveCount(1);
    const text = await page.locator("main").innerText();
    for (const word of NEW_CARD_WORDS) expect([locale, word, text.includes(word)]).toEqual([locale, word, false]);
    // Choosing "my computer" shows the plain address, model and key fields, no presets.
    await choices.locator('[data-choice="local"]').click();
    await expect(page.locator("[data-model-input]")).toBeVisible();
    await expect(page.locator("[data-openrouter-notice], [data-openrouter-connect], [data-model-picker]")).toHaveCount(0);
  }
});

test("settings saved as OpenRouter in another language look and behave like the plain card here, and a forged return is ignored", async ({ page }) => {
  await open(page, "/en");
  await seedSettings(page, { mode: "endpoint", preset: "openrouter", endpoint: "https://openrouter.ai/api/v1", apiKey: "test-key-not-real-0002" });
  for (const locale of NOT_OFFERED) {
    await open(page, `/${locale}/settings?code=forged&state=forged`);
    await expect(page.locator("[data-ai-choices] input[type=radio]")).toHaveCount(3);
    await expect(page.locator('[data-choice="local"]')).toBeChecked();
    await expect(page.locator("[data-openrouter-notice], [data-openrouter-connect], [data-model-picker]")).toHaveCount(0);
    await expect(page.locator("[data-ai-status]")).toHaveCount(0);
    // The page was left as it was found: no handling of a return that is not this language's feature.
    await expect(page).toHaveURL(/code=forged/);
  }
});
