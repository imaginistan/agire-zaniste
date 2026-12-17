/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { expect, type Page } from "@playwright/test";

/** English and Turkish words that must never appear as interface text on a Kurmanji screen. */
const STOP_WORDS = [
  "the", "and", "lesson", "lessons", "word", "words", "meaning", "next", "back", "learn", "language", "languages", "settings", "loading", "choose", "yet",
  "kelime", "anlamı", "sonraki", "henüz", "için", "bahçe", "öğren", "seç", "dili", "yok", "değil", "ders dili",
];

/**
 * Visible text that the page presents as interface text: text inside an element marked with
 * another language (taught words, labelled originals, language names) is that language's, not the
 * interface's, and is left out.
 */
async function interfaceText(page: Page): Promise<string> {
  return page.evaluate(() => {
    const ui = document.documentElement.lang;
    const out: string[] = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const el = node.parentElement;
      if (!el || !node.textContent?.trim()) continue;
      if (el.closest("script, style, [hidden], .sr-only, details:not([open]) > :not(summary)")) continue;
      const style = getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden") continue;
      const lang = el.closest("[lang]")?.getAttribute("lang") ?? ui;
      if (lang.split("-")[0] !== ui) continue;
      out.push(node.textContent);
    }
    return out.join(" ");
  });
}

export async function expectNoForeignInterfaceText(page: Page) {
  const text = (await interfaceText(page)).toLocaleLowerCase("tr");
  const found = STOP_WORDS.filter((w) => new RegExp(`(^|[^\\p{L}])${w}([^\\p{L}]|$)`, "u").test(text));
  expect(found, `English or Turkish interface text on ${page.url()}`).toEqual([]);
}

