/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import AxeBuilder from "@axe-core/playwright";
import { expectNoForeignInterfaceText } from "./foreign-text";
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

/**
 * Any interface language with any learned language: helper text in the interface language where
 * translated, otherwise the original labelled with its language; taught words in the learned
 * language; meanings from the offline lexicon; the learned language remembered on the device.
 */

async function open(page: Page, url: string) {
  await page.goto(url);
  await page.waitForSelector("html[data-hydrated]");
}

interface Lesson {
  items: { id: string; prompt: { text?: string }; options?: { id: string; emoji?: string; text?: string }[]; correctOptionId?: string }[];
}

async function lesson(request: APIRequestContext, path: string): Promise<Lesson> {
  return (await (await request.get(`/content/lessons/${path}.json`)).json()) as Lesson;
}

/** Taps a wrong option of the card on screen, so the hint appears. */
async function miss(page: Page, card: Lesson["items"][number]) {
  const wrong = card.options!.find((o) => o.id !== card.correctOptionId)!;
  await page.getByRole("button", { name: wrong.text ?? wrong.emoji!, exact: true }).click();
}

async function hit(page: Page, card: Lesson["items"][number]) {
  const right = card.options!.find((o) => o.id === card.correctOptionId)!;
  await page.getByRole("button", { name: right.text ?? right.emoji!, exact: true }).click();
}

/** The learned language kept in this device's IndexedDB (idb-keyval's "settings" record). */
async function storedLearnLanguage(page: Page): Promise<string | undefined> {
  return page.evaluate(
    () =>
      new Promise<string | undefined>((resolve) => {
        const req = indexedDB.open("keyval-store");
        req.onsuccess = () => {
          const get = req.result.transaction("keyval").objectStore("keyval").get("settings");
          get.onsuccess = () => resolve((get.result as { learnLanguage?: string } | undefined)?.learnLanguage);
          get.onerror = () => resolve(undefined);
        };
        req.onerror = () => resolve(undefined);
      }),
  );
}

test("Turkish interface learning Kurmanji: translated help in Turkish, the rest labelled Kurmanji, meanings on tap", async ({ page, request }) => {
  const reng = await lesson(request, "ku-kurmanji/reng");
  await open(page, "/tr/learn/ku-kurmanji/reng");
  // The title has no Turkish translation: shown in Kurmanji and labelled so.
  const title = page.locator("h1 [data-helper=title]");
  await expect(title).toHaveAttribute("lang", "kmr");
  await expect(page.locator("h1")).toContainText(/Kurmancî\W*dilinde/);

  // After a miss the hint is the Turkish translation, marked as Turkish.
  await miss(page, reng.items[0]);
  const hint = page.locator("[data-helper=hint]");
  await expect(hint).toHaveText("🔴 kırmızı");
  await expect(hint).toHaveAttribute("lang", "tr");

  // "In my language" reveals the prompt's meaning; the taught word stays Kurmanji.
  await page.getByRole("button", { name: /Benim dilimde/ }).click();
  await expect(page.locator("[data-meaning]").first()).toHaveText("kırmızı");
  await expect(page.locator("[data-words]").first()).toHaveAttribute("lang", "kmr");

  // Tap the taught word: the dictionary card gives its Turkish meaning.
  await page.locator('button[data-word="sor"]').click();
  const card = page.getByRole("dialog", { name: "Sözlük" });
  await expect(card.locator("[data-word-meaning] span[lang=tr]")).toHaveText("kırmızı");
  await page.keyboard.press("Escape");

  // A lesson without any Turkish translation: the hint is the Kurmanji original, labelled.
  const hejmar = await lesson(request, "ku-kurmanji/hejmar");
  await open(page, "/tr/learn/ku-kurmanji/hejmar");
  await miss(page, hejmar.items[0]);
  await expect(page.locator("[data-helper=hint]")).toHaveAttribute("lang", "kmr");
  await expect(page.getByText(/Kurmancî\W*dilinde/).first()).toBeVisible();
});

test("Kurmanji interface learning Zazaki: meanings in Kurmanji, nothing English or Turkish on screen", async ({ page, request }) => {
  const reng = await lesson(request, "ku-zazaki/reng");
  await open(page, "/ku-kurmanji/learn/ku-zazaki/reng");
  await expectNoForeignInterfaceText(page);
  // First card: no Kurmanji translation of its hint, so the Zazaki original is labelled.
  await miss(page, reng.items[0]);
  await expect(page.locator("[data-helper=hint]")).toHaveAttribute("lang", "zza");
  await expect(page.getByText(/bi\W*Zazakî/).first()).toBeVisible();
  await hit(page, reng.items[0]);
  await page.getByRole("button", { name: /Pêş/ }).click();

  // Second card: translated into Kurmanji.
  await miss(page, reng.items[1]);
  await expect(page.locator("[data-helper=hint]")).toHaveText("🟢 kesk");
  await expect(page.locator("[data-helper=hint]")).toHaveAttribute("lang", "kmr");
  await page.locator('button[data-word="kesk"]').click();
  const card = page.getByRole("dialog", { name: "Ferheng" });
  await expect(card.locator("[data-word-meaning] span[lang=kmr]")).toHaveText("kesk");
  await expectNoForeignInterfaceText(page);
});

test("Sorani interface learning Kurmanji: right-to-left shell, taught words left-to-right", async ({ page }) => {
  await open(page, "/ku-sorani/learn/ku-kurmanji/reng");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  // The title is translated into Sorani and marked so.
  await expect(page.locator("h1 [data-helper=title]")).toHaveText("ڕەنگەکان");
  await expect(page.locator("h1 [data-helper=title]")).toHaveAttribute("lang", "ckb");
  // The lesson area and the taught word run left to right in Kurmanji.
  await expect(page.locator("[data-content-dir='ltr']").first()).toBeVisible();
  const word = page.locator("[data-words]").first();
  await expect(word).toHaveAttribute("dir", "ltr");
  await expect(word).toHaveAttribute("lang", "kmr");
  await page.locator('button[data-word="sor"]').click();
  const meaning = page.locator("[data-word-meaning] span[lang=ckb]");
  await expect(meaning).toHaveText("سوور");
  await expect(meaning).toHaveAttribute("dir", "rtl");
});

test("Kurmanji interface learning Turkish: an honest empty state, and the garden works from the lexicon", async ({ page }) => {
  await open(page, "/ku-kurmanji/learn/tr");
  const empty = page.locator("[data-empty-language=lessons]");
  await expect(empty).toContainText("Hîn bi vî zimanî ders tune ne.");
  await expect(empty.getByRole("link", { name: "Kargeha Mamosteyan veke" })).toHaveAttribute("href", "/ku-kurmanji/studio");
  await expectNoForeignInterfaceText(page);
  await open(page, "/ku-kurmanji/learn/tr");
  await expect(page.locator("[data-empty-language=lessons]")).toBeVisible();

  // The empty state has one clear action (the teacher's workshop); the garden is behind the Learn gate.
  await expect(page.locator("[data-empty-language=lessons] a")).toHaveCount(1);
  await open(page, "/ku-kurmanji/garden/tr");
  await page.getByRole("button", { name: "Tovên pêşîn biçîne" }).click();
  // The word to learn is Turkish; the choices carry their meaning in Kurmanji.
  const word = page.locator("[data-garden-word]");
  await expect(word).toHaveAttribute("lang", "tr");
  await expect(page.locator("[data-choice] span[lang=kmr]").first()).toBeVisible();
  await expectNoForeignInterfaceText(page);
});

test("the menu's language selects switch the interface on a lesson page and keep the page and the learned language", async ({ page }) => {
  await open(page, "/tr/learn/ku-kurmanji/reng");
  const control = page.locator("[data-shell-menu]");
  await control.click();
  await expect(control).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByLabel("Ekran dili")).toHaveValue("tr");
  await expect(page.getByLabel("Öğrendiğim dil")).toHaveValue("ku-kurmanji");
  await page.getByLabel("Ekran dili").selectOption("ku-kurmanji");
  await expect(page).toHaveURL(/\/ku-kurmanji\/learn\/ku-kurmanji\/reng$/);
  await page.waitForSelector("html[lang=kmr]");
  await expect(page.locator("h1")).toBeVisible();

  // Keyboard: open, Escape closes and returns focus.
  await control.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByLabel("Zimanê ekranê")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(control).toBeFocused();
  await expect(page.getByLabel("Zimanê ekranê")).toBeHidden();

  // The learned language changes separately: the lessons of the new language.
  await control.click();
  await page.getByLabel("Ez hîn dibim").selectOption("ku-zazaki");
  await expect(page).toHaveURL(/\/ku-kurmanji\/learn\/ku-zazaki$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "kmr");
});

test("the learned language is remembered on the device and survives a reload", async ({ page }) => {
  // First visit: nothing is assumed from the interface language; the garden asks.
  await open(page, "/ku-kurmanji/garden");
  await expect(page.locator("[data-garden=choose]")).toBeVisible();
  await expect(page.locator("[data-continue]")).toHaveCount(0);

  await open(page, "/tr/learn/ku-sorani");
  await expect.poll(() => storedLearnLanguage(page)).toBe("ku-sorani");
  await open(page, "/tr");
  await expect(page.locator("[data-continue]")).toHaveAttribute("data-continue", "ku-sorani");
  await page.reload();
  await page.waitForSelector("html[data-hydrated]");
  await expect(page.locator("[data-continue]")).toHaveAttribute("href", "/tr/learn/ku-sorani");
  // The lessons place behind the Learn gate opens the remembered language too.
  await open(page, "/tr/gate/learn");
  await expect(page.locator("[data-nav-learn]").first()).toHaveAttribute("href", "/tr/learn/ku-sorani");
  // Another interface language keeps the same learned language.
  await open(page, "/ar/garden");
  await expect(page.locator("[data-garden=garden] nav a[aria-current=page]")).toHaveAttribute("href", "/ar/garden/ku-sorani");
  await open(page, "/ar");
  await expect(page.locator("[data-continue]")).toHaveAttribute("href", "/ar/learn/ku-sorani");
});

test("Kurmanji main screens show no English or Turkish interface text", async ({ page }) => {
  for (const url of ["/ku-kurmanji", "/ku-kurmanji/learn/ku-zazaki", "/ku-kurmanji/learn/ku-zazaki", "/ku-kurmanji/library", "/ku-kurmanji/garden/ku-zazaki", "/ku-kurmanji/ai", "/ku-kurmanji/tv", "/ku-kurmanji/diploma", "/ku-kurmanji/settings"]) {
    await open(page, url);
    await expectNoForeignInterfaceText(page);
  }
  // The open menu too.
  await page.locator("[data-shell-menu]").click();
  await expectNoForeignInterfaceText(page);
});

test("the menu and the new screens pass the accessibility scan", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const url of ["/ku-sorani/learn/ku-kurmanji/reng", "/ku-kurmanji/learn/tr", "/ku-kurmanji/garden", "/tr/library"]) {
    await open(page, url);
    await page.locator("[data-shell-menu]").click();
    await page.waitForTimeout(700);
    const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    const serious = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${url} ${v.id}: ${v.nodes[0]?.target.join(" ")}`);
    expect(serious).toEqual([]);
  }
});
