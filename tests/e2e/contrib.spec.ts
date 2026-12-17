/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { scriptsKept } from "./offline";
import { watchPage } from "./diagnose";

/**
 * Developing the school by chatting, with NO model (the guided path): every kind is finished by
 * tapping, shown in plain words and as a live preview, kept, seen in the real screens with the
 * "my changes" mark, still there after an offline reload, and undone. The status route is never
 * opened to a model here, and the publish route is mocked (a real GitHub token may exist).
 */

test.use({ viewport: { width: 412, height: 860 } });

async function open(page: Page, url: string) {
  await test.step(`open ${url}`, async () => {
    await page.goto(url);
    // Its own limit, so a page that never hydrates is named in the report instead of the whole test timing out.
    await page.waitForSelector("html[data-hydrated]", { timeout: 20_000 });
  });
}

/** Never let a test reach a model or GitHub: the studio sees a server without either. */
async function closedServer(page: Page) {
  await page.route("**/api/studio/status", (route) => route.fulfill({ json: { studio: "not-configured", wrongCode: false, llm: false, github: false } }));
  await page.route("**/api/studio/publish", (route) => route.abort());
  await page.route("**/api/studio/publish-contributions", (route) => route.abort());
}

const chat = (page: Page) => page.locator("[data-contrib-chat]");
const tap = async (page: Page, id: string, timeout?: number) => {
  await chat(page).locator(`[data-choice="${id}"]`).first().click({ timeout });
};
const start = async (page: Page, kind: string) => {
  await chat(page).locator(`[data-kind="${kind}"]`).click();
};
async function keep(page: Page) {
  await chat(page).locator('[data-action="keep"]').click();
  await expect(chat(page).locator('[data-kept="kept"]')).toBeVisible();
}

/** Reloads `url` with no network and runs the check again. */
async function offlineReload(page: Page, context: BrowserContext, url: string, check: () => Promise<void>) {
  await test.step(`offline reload of ${url}`, async () => {
    await open(page, url);
    await scriptsKept(page);
    await expect.poll(async () => page.evaluate(async (u) => !!(await caches.match(u)), url), { timeout: 15_000 }).toBe(true);
    // Firefox does not hand a navigation to the service worker while Playwright is routing
    // requests, so the routes come off for the offline part and go back on after it.
    // "ignoreErrors", not "wait": in Chromium the routes also see the service worker's own requests,
    // and a handler still waiting on one of those must not hold the test (it timed out in CI).
    await page.unrouteAll({ behavior: "ignoreErrors" });
    await context.setOffline(true);
    await page.reload({ timeout: 20_000 });
    await page.waitForSelector("html[data-hydrated]", { timeout: 20_000 });
    await check();
    await context.setOffline(false);
    await closedServer(page);
  });
}

async function undoAll(page: Page) {
  await open(page, "/tr/studio");
  const items = page.locator("[data-my-changes] [data-kept-item]");
  await expect(items.first()).toBeVisible();
  for (let n = await items.count(); n > 0; n--) {
    await page.locator("[data-my-changes]").getByRole("button", { name: "Bu değişikliği geri al" }).first().click();
    await expect(items).toHaveCount(n - 1);
  }
}

test("b. change a lesson by tapping: summary, live preview, the mark in the list and the player, offline, undo", async ({ page, context }) => {
  await closedServer(page);
  await open(page, "/tr/studio");
  await start(page, "lesson-edit");
  for (const id of ["ku-kurmanji", "reng", "add", "colours", "orange", "c3"]) await tap(page, id);
  const proposal = chat(page).locator('[data-proposal="lesson-edit"]');
  await expect(proposal.locator("[data-summary]")).toContainText("“Reng” dersine 3. karttan sonra 1 kart (“porteqalî”) ekler");
  await expect(proposal.locator('[data-preview="lesson"]')).toBeVisible();
  await proposal.locator("[data-summary]").evaluate((el) => {
    el.scrollIntoView({ block: "start" });
    window.scrollBy(0, -90);
  });
  await keep(page);

  await open(page, "/tr/learn/ku-kurmanji");
  await expect(page.locator('[data-overlay-bar="mine"]')).toBeVisible();
  const reng = page.locator('li[data-lesson-id="reng"]');
  await expect(reng.locator("[data-mine-mark]")).toBeVisible();
  await expect(reng).toContainText("7 kart");
  await reng.scrollIntoViewIfNeeded();

  await offlineReload(page, context, "/tr/learn/ku-kurmanji/reng", async () => {
    await expect(page.locator('[data-overlay-bar="mine"]')).toBeVisible();
  });
  // The switch shows the shipped version, and back.
  await page.locator("[data-overlay-bar]").getByRole("button", { name: "Asıl hâlini göster" }).click();
  await expect(page.locator('[data-overlay-bar="shipped"]')).toBeVisible();
  await page.locator("[data-overlay-bar]").getByRole("button", { name: "Değişikliklerimi göster" }).click();
  await expect(page.locator('[data-overlay-bar="mine"]')).toBeVisible();

  await undoAll(page);
  await open(page, "/tr/learn/ku-kurmanji");
  await expect(page.locator('li[data-lesson-id="reng"] [data-mine-mark]')).toHaveCount(0);
  await expect(page.locator("[data-overlay-bar]")).toHaveCount(0);
});

test("c. translate a lesson's help texts by tapping, see them in the list, offline, undo", async ({ page, context }) => {
  await closedServer(page);
  await open(page, "/en/studio");
  await start(page, "translation");
  for (const id of ["ku-kurmanji", "reng"]) await tap(page, id);
  // Title: the teacher's own words; then a lexicon meaning where there is one, else skip.
  await chat(page).locator('[data-step="t:title"] input').fill("Colours");
  await chat(page).locator('[data-step="t:title"] button[type="submit"]').click();
  for (let i = 0; i < 14; i++) {
    const step = chat(page).locator('[data-step^="t:"]');
    if ((await step.count()) === 0) break;
    const word = step.locator('[data-choice^="word:"]');
    if ((await word.count()) > 0) await word.first().click();
    else await step.locator('[data-choice="__skip"]').click();
  }
  const proposal = chat(page).locator('[data-proposal="translation"]');
  await expect(proposal.locator("[data-summary]")).toContainText("help texts in English to “Reng”");
  await expect(proposal.locator('[data-preview="lesson"]')).toBeVisible();
  await keep(page);

  await open(page, "/en/learn/ku-kurmanji");
  const reng = page.locator('li[data-lesson-id="reng"]');
  await expect(reng).toContainText("Colours");
  await expect(reng.locator("[data-mine-mark]")).toBeVisible();
  await offlineReload(page, context, "/en/learn/ku-kurmanji", async () => {
    await expect(page.locator('li[data-lesson-id="reng"]')).toContainText("Colours");
  });
  await open(page, "/en/studio");
  await page.locator("[data-my-changes]").getByRole("button", { name: "Undo this change" }).click();
  await expect(page.locator("[data-my-changes] [data-kept-item]")).toHaveCount(0);
  await open(page, "/en/learn/ku-kurmanji");
  await expect(page.locator('li[data-lesson-id="reng"]')).not.toContainText("Colours");
});

test("d. propose a word by tapping (and typing the word): a lexicon card, mine and not reviewed, offline, undo", async ({ page, context }) => {
  await closedServer(page);
  await open(page, "/tr/studio");
  await start(page, "lexicon");
  for (const id of ["correct-word", "ku-kurmanji", "colours", "red"]) await tap(page, id);
  await chat(page).locator('[data-step="word"] input').fill("sorik");
  await chat(page).locator('[data-step="word"] button[type="submit"]').click();
  await tap(page, "region");
  const proposal = chat(page).locator('[data-proposal="lexicon"]');
  await expect(proposal.locator("[data-summary]")).toContainText("“sor” yerine “sorik” önerir");
  await expect(proposal.locator('[data-preview="lexicon"]')).toContainText("henüz gözden geçirilmedi");
  await keep(page);
  await expect(page.locator("[data-my-words]")).toContainText("sorik");
  await offlineReload(page, context, "/tr/studio", async () => {
    await expect(page.locator("[data-my-words]")).toContainText("sorik");
    await expect(page.locator('[data-kept-item="lexicon"]')).toBeVisible();
  });
  await undoAll(page);
  await expect(page.locator("[data-my-words]")).toHaveCount(0);
});

test("f. change the lesson order by tapping, see it in the lesson list, offline, undo", async ({ page, context }) => {
  await closedServer(page);
  await open(page, "/tr/learn/ku-kurmanji");
  const first = await page.locator("section[data-subject=language] li[data-lesson-id]").first().getAttribute("data-lesson-id");
  expect(first).toBe("reng");
  await open(page, "/tr/studio");
  await start(page, "curriculum");
  for (const id of ["ku-kurmanji", "1"]) await tap(page, id);
  // The order list is long and sits inside the chat's own scroll area; the first row is brought to
  // the middle of it before the tap, so no neighbouring line covers the button (Chromium on CI).
  const down = chat(page).getByRole("button", { name: "Aşağı taşı: Reng" });
  await down.evaluate((el) => el.scrollIntoView({ block: "center" }));
  await down.click();
  await chat(page).getByRole("button", { name: "Bu sıra doğru" }).click();
  const proposal = chat(page).locator('[data-proposal="curriculum"]');
  await expect(proposal.locator('[data-preview="order"] li').first()).not.toHaveText("Reng");
  await keep(page);
  const check = async () => {
    await expect(page.locator('[data-overlay-bar="mine"]')).toBeVisible();
    await expect(page.locator("section[data-subject=language] li[data-lesson-id]").nth(1)).toHaveAttribute("data-lesson-id", "reng");
  };
  await open(page, "/tr/learn/ku-kurmanji");
  await check();
  await offlineReload(page, context, "/tr/learn/ku-kurmanji", check);
  await undoAll(page);
  await open(page, "/tr/learn/ku-kurmanji");
  await expect(page.locator("section[data-subject=language] li[data-lesson-id]").first()).toHaveAttribute("data-lesson-id", "reng");
});

test("g. make a small game by tapping, try it in the sandboxed preview, find it in the game maker, offline, undo", async ({ page, context }) => {
  await closedServer(page);
  await open(page, "/tr/studio");
  await start(page, "game");
  for (const id of ["collect", "🐱", "🍎", "3", "title:collect"]) await tap(page, id);
  const proposal = chat(page).locator('[data-proposal="game"]');
  await expect(proposal.locator("[data-summary]")).toContainText("“Hepsini topla” oyunu: 3 nesne");
  await proposal.getByRole("button", { name: "Sağ", exact: true }).click();
  await keep(page);
  const check = async () => {
    await expect(page.locator('optgroup[label="Oyunlarım"] option')).toHaveText("Hepsini topla");
  };
  await open(page, "/tr/game-maker");
  await check();
  await offlineReload(page, context, "/tr/game-maker", check);
  await undoAll(page);
  await open(page, "/tr/game-maker");
  await expect(page.locator('optgroup[label="Oyunlarım"]')).toHaveCount(0);
});

test("h. write a wish by tapping, honestly labelled, kept with the other changes, offline, undo", async ({ page, context }) => {
  await closedServer(page);
  await open(page, "/tr/studio");
  await expect(chat(page)).toContainText("uygulamanın kendi kodunu asla");
  await start(page, "wish");
  for (const id of ["bigger", "teachers", "__skip", "phone"]) await tap(page, id);
  const proposal = chat(page).locator('[data-proposal="wish"]');
  await expect(proposal.locator("[data-summary]")).toContainText("Bir dilek: Telefonumda daha büyük düğmeler");
  await expect(proposal.locator('[data-preview="wish"]')).toContainText("kendiliğinden değişmez");
  await keep(page);
  await offlineReload(page, context, "/tr/studio", async () => {
    await expect(page.locator('[data-kept-item="wish"]')).toBeVisible();
  });
  await undoAll(page);
});

test("free text with no model: the workshop says so, offers the kinds, and a wish starts with the words", async ({ page }) => {
  await closedServer(page);
  await open(page, "/tr/studio");
  await chat(page).getByRole("textbox", { name: /Ne istediğini/ }).fill("Çocuklar kendi seslerini dinleyebilsin");
  await chat(page).getByRole("button", { name: "Sözlerimi gönder" }).click();
  await expect(chat(page)).toContainText("Bağlı bir asistan yok");
  await start(page, "wish");
  await expect(chat(page).locator('[data-question="forWhom"]')).toBeVisible();
  await expect(chat(page)).toContainText("Çocuklar kendi seslerini dinleyebilsin");
});

test("give two contributions to another teacher, who reviews them in another browser", async ({ page, browser }) => {
  await closedServer(page);
  await open(page, "/tr/studio");
  await start(page, "wish");
  for (const id of ["sound", "level-1", "children", "children"]) await tap(page, id);
  await keep(page);
  await start(page, "game");
  for (const id of ["avoid", "👧", "🐝", "5", "title:avoid"]) await tap(page, id);
  await keep(page);
  await expect(page.locator("[data-my-changes] [data-kept-item]")).toHaveCount(2);
  const download = page.waitForEvent("download");
  await page.locator('[data-action="give"]').click();
  const file = await download;
  const zip = await (await file.createReadStream()).toArray();

  const other = await browser.newContext({ viewport: { width: 412, height: 860 } });
  const receiver = await other.newPage();
  await closedServer(receiver);
  await open(receiver, "/tr/studio");
  await receiver.locator('input[type="file"][accept*="zip"]').setInputFiles({ name: file.suggestedFilename(), mimeType: "application/zip", buffer: Buffer.concat(zip) });
  const review = receiver.locator("[data-review]");
  await expect(review).toContainText("2 değişiklik");
  await expect(review).toContainText("İmzalı");
  const items = review.locator("[data-review-item]");
  await expect(items).toHaveCount(2);
  await expect(items.nth(0).locator("[data-summary]")).toContainText("Bir dilek: Daha çok ses ve konuşma");
  await items.nth(1).locator("summary").click();
  await expect(items.nth(1).locator('[data-preview="game"]')).toBeVisible();
  await review.evaluate((el) => {
    el.scrollIntoView({ block: "start" });
    window.scrollBy(0, -90);
  });
  await items.nth(0).locator('[data-action="keep"]').click();
  await items.nth(1).locator('[data-action="decline"]').click();
  await expect(items.nth(0).locator('[data-decided="kept"]')).toBeVisible();
  await expect(items.nth(1).locator('[data-decided="declined"]')).toBeVisible();
  const results = await new AxeBuilder({ page: receiver }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(results.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes[0]?.target.join(" ")}`)).toEqual([]);
  await review.getByRole("button", { name: "Bitti" }).click();
  await expect(receiver.locator('[data-kept-item="wish"]')).toBeVisible();
  await expect(receiver.locator('[data-kept-item="game"]')).toHaveCount(0);
  await other.close();
});

test("send to the school: with publishing open the request is one strict body (route mocked); closed, the app says so", async ({ page, browserName }) => {
  test.skip(browserName === "webkit", "Playwright's WebKit lets this POST pass the route handler; the request body is built by the same code in every browser");
  let sent: unknown = null;
  await page.route("**/api/studio/status", (route) => route.fulfill({ json: { studio: "open", wrongCode: false, llm: false, github: true } }));
  await page.route("**/api/studio/publish-contributions", async (route) => {
    sent = route.request().postDataJSON();
    await route.fulfill({ json: { prUrl: "https://example.invalid/pull/7", prNumber: 7, branch: "contributions/x" } });
  });
  await page.route("**/api/studio/publish", (route) => route.abort());
  await open(page, "/tr/studio");
  await start(page, "wish");
  for (const id of ["reading", "level-2", "__skip", "alone"]) await tap(page, id);
  await keep(page);
  const send = page.locator('[data-send="open"]');
  await expect(send.locator('[data-action="send"]')).toBeDisabled();
  await send.getByRole("checkbox").nth(0).check();
  await send.getByRole("checkbox").nth(1).check();
  await send.locator('[data-action="send"]').click();
  await expect(send).toContainText("Gönderildi");
  const body = sent as { contributions: { kind: string; wish: { what: string; forWhom: string; locale: string }; author: { penName: string } }[]; website: string; permanenceConsent: boolean; contributionStatement: boolean };
  expect(Object.keys(body).sort()).toEqual(["contributionStatement", "contributions", "permanenceConsent", "website"]);
  expect(body.website).toBe("");
  expect(body.permanenceConsent).toBe(true);
  expect(body.contributionStatement).toBe(true);
  expect(body.contributions).toHaveLength(1);
  expect(body.contributions[0].kind).toBe("wish");
  expect(body.contributions[0].wish).toMatchObject({ what: "Öğrenenler için daha kolay okuma", forWhom: "level-2", locale: "tr" });
  expect(JSON.stringify(body)).not.toMatch(/audioData|teacherKey/);

  await page.unroute("**/api/studio/status");
  await closedServer(page);
  await open(page, "/tr/studio");
  await expect(page.locator('[data-send="closed"]')).toContainText("göndermeye açık değil");
  await expect(page.locator('[data-action="download"]')).toBeVisible();
  const download = page.waitForEvent("download");
  await page.locator('[data-action="download"]').click();
  expect((await download).suggestedFilename()).toBe("contributions.zip");
});

test("right-to-left: the Sorani workshop leads a wish by tapping", async ({ page }) => {
  await closedServer(page);
  await open(page, "/ku-sorani/studio");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  expect(await chat(page).evaluate((el) => getComputedStyle(el).direction)).toBe("rtl");
  await start(page, "wish");
  for (const id of ["game", "everyone", "time", "teachers"]) await tap(page, id);
  await expect(chat(page).locator('[data-proposal="wish"] [data-summary]')).toContainText("ئاواتێک");
  await keep(page);
});

test("no serious accessibility problems in the workshop chat with a proposal open", async ({ page }) => {
  // This journey has failed on WebKit in CI only; a failing step leaves a dump of the chat in the job log.
  const { explain } = watchPage(page);
  await closedServer(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, "/ku-kurmanji/studio");
  await start(page, "lesson-edit");
  for (const id of ["ku-kurmanji", "reng", "picture", "c1"]) await explain(`tap ${id}`, "[data-contrib-chat]", () => tap(page, id));
  await explain("tap option:o1", "[data-contrib-chat]", () => tap(page, "option:o1", 30_000));
  await tap(page, "food");
  await tap(page, "apple");
  await expect(chat(page).locator('[data-proposal="lesson-edit"]')).toBeVisible();
  await page.waitForTimeout(700);
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(results.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.length}× ${v.nodes[0]?.target.join(" ")} — ${v.help}`)).toEqual([]);
});

