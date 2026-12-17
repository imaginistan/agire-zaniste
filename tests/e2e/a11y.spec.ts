/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

/** Automated accessibility scan (axe-core, WCAG 2.1 A/AA rules) of the main screens. */
const SCREENS = [
  "/ku-kurmanji",
  "/ku-kurmanji/learn/ku-kurmanji",
  "/ku-kurmanji/learn/ku-kurmanji/reng",
  "/ku-kurmanji/learn/ku-kurmanji/biranina-heywanan",
  "/ku-kurmanji/learn/ku-kurmanji/feki-an-heywan",
  "/ku-kurmanji/learn/ku-kurmanji/strana-rengan",
  "/ku-kurmanji/learn/ku-sorani",
  "/ku-kurmanji/learn/ku-kurmanji/zekaya-cekiri-cawa-difikire",
  "/ku-kurmanji/learn/ku-sorani/req-shil-gaz",
  "/ku-kurmanji/library",
  "/ku-kurmanji/library/ku-sorani/robot-u-tow",
  "/ku-kurmanji/tv",
  "/ku-sorani/tv/rengen-kilime",
  "/ku-kurmanji/media-studio",
  "/ku-kurmanji/lab",
  "/ku-sorani/game-maker",
  "/tr/ai",
  "/ku-sorani/ai",
  "/ku-kurmanji/studio",
  "/ku-kurmanji/settings",
  "/ku-kurmanji/diploma",
  "/tr/learn",
  "/tr/gate/learn",
  "/ku-kurmanji/gate/make",
  "/ar/gate/share",
  "/ku-sorani/gate/develop",
  "/tr/record",
  "/tr/translate",
  "/ku-sorani/cira",
  "/tr/settings",
  "/tr/garden/ku-kurmanji",
  "/tr/radio",
  "/tr/media-studio",
  "/tr/poster/ku-kurmanji",
  "/ku-sorani/garden/ku-sorani",
  "/ku-kurmanji/about",
  "/ku-kurmanji/teacher/verify",
  "/ku-sorani",
  "/fa/learn/fa",
];

async function scan(page: Page, url: string) {
  await page.goto(url);
  await page.waitForSelector("html[data-hydrated]");
  // Let the uplink entrance animation finish so colours are measured at rest.
  await page.waitForTimeout(700);
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  return results.violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => `${v.id} (${v.impact}): ${v.nodes.length}× — ${v.nodes[0]?.target.join(" ")} — ${v.help}`);
}

for (const url of SCREENS) {
  test(`no serious accessibility problems on ${url}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    expect(await scan(page, url)).toEqual([]);
  });
}
