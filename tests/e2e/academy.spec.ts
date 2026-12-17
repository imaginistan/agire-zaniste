/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { scriptsKept } from "./offline";

/**
 * The Academy: evidence from the studio draft, the record moving between devices, a full review
 * round between three devices ending in a self-issued micro-credential on /verify, paper mode,
 * offline reading, right-to-left and the accessibility rules used elsewhere.
 */
const LESSON = JSON.parse(readFileSync(join(process.cwd(), "content/lessons/ku-kurmanji/reng.json"), "utf8"));
const BASE = "/tr/academy/mother-tongue-teaching";
const REFLECTION =
  "Renkler dersini küçük bir grupla oynadık. Önce resimlere baktık, sonra sözcükleri birlikte söyledik. Çocuklar dinle düğmesini çok sevdi; ama iki kart birbirine çok benziyordu ve bazıları karıştırdı. Bir dahaki sefere o kartlardan birini değiştireceğim ve dersi daha kısa tutacağım. Sesli okumayı da önce ben yapacağım, sonra çocuklara bırakacağım. Grup çalışması iyi gitti; sıra beklemek kolay oldu. Ders sonunda her çocuk en az bir rengi kendi dilinde söyledi. Bir sonraki derste aynı renkleri bir şarkıyla tekrar edeceğim ve çocukların kendi seslerini kaydetmelerine izin vereceğim; böylece dersin sesi de onların olacak.";

async function open(page: Page, url: string) {
  await page.goto(url);
  await page.waitForSelector("html[data-hydrated]");
}

/** Writes a value into the app's IndexedDB store (idb-keyval) the way the app itself would. */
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

/** Saves a download outside the browser context, so it outlives the device that made it. */
const SAVED = mkdtempSync(join(tmpdir(), "academy-e2e-"));
let saved = 0;
async function download(page: Page, click: () => Promise<void>): Promise<string> {
  const waiting = page.waitForEvent("download");
  await click();
  const file = await waiting;
  const path = join(SAVED, `${saved++}-${file.suggestedFilename()}`);
  await file.saveAs(path);
  return path;
}

/** Completes the reading and the reflection of the last module (no studio needed). */
async function completePractice(page: Page) {
  await open(page, `${BASE}/classroom-practice`);
  await page.getByRole("button", { name: "Metni okudum" }).click();
  await expect(page.locator('[data-evidence="reading"]')).toHaveAttribute("data-evidence-done", "yes");
  await page.locator('[data-evidence="reflection"] textarea').fill(REFLECTION);
  await page.locator('[data-evidence="reflection"]').getByRole("button", { name: "Kaydet ve imzala" }).click();
  await expect(page.locator('[data-evidence="reflection"]')).toHaveAttribute("data-evidence-done", "yes");
}

async function reviewIn(browser: Browser, evidence: string, penName: string): Promise<string> {
  const context = await browser.newContext({ acceptDownloads: true });
  const page = await context.newPage();
  await open(page, "/tr/academy/review");
  await page.getByLabel("Takma ad (isteğe bağlı)").fill(penName);
  await page.locator("[data-evidence-input]").setInputFiles(evidence);
  await expect(page.locator("[data-claim]")).toBeVisible();
  await expect(page.getByText("Her kayıt öğrenen tarafından imzalanmış ve her dosya sağlam.")).toBeVisible();
  const file = await download(page, () => page.getByRole("button", { name: "Bu kanıtı onaylıyorum: imzala" }).click());
  await context.close();
  return file;
}

test("the first page states its purpose and the honest line, names no age, and lists the programme", async ({ page }) => {
  await open(page, "/tr/academy");
  await expect(page.locator("[data-honest-line]")).toHaveText(
    "Bir imza, kaydı kimin verdiğini ve değiştirilmediğini kanıtlar. Kaydın ne değerde olduğuna karar vermez.",
  );
  // Nobody is asked or told an age: the Academy is open to everyone.
  await expect(page.locator("[data-age-statement]")).toHaveCount(0);
  expect(await page.locator("main").innerText()).not.toMatch(/yaş/);
  await expect(page.getByRole("link", { name: /Ana dilde öğretim/ })).toBeVisible();
  const text = (await page.locator("main").innerText()).toLowerCase();
  for (const word of ["üniversite", "diploma", "lisans"]) expect(text).not.toContain(word);
  await page.getByRole("link", { name: /Ana dilde öğretim/ }).click();
  await expect(page.locator("[data-module-progress]")).toHaveCount(6);
});

test("the Academy stands behind the Learn gate for everyone, whatever age an older version stored", async ({ page }) => {
  await open(page, "/tr");
  // An age kept by an earlier version changes nothing.
  await putKeyval(page, "settings", { teacherMode: false, contributorName: "", learnerName: "", scripts: {}, ageGroup: "3-6" });
  await open(page, "/tr/gate/learn");
  await expect(page.locator('main a[href="/tr/academy"]')).toBeVisible();
  await page.locator('main a[href="/tr/academy"]').click();
  await expect(page).toHaveURL(/\/tr\/academy$/);
  await expect(page.locator("[data-trail-gate=learn]")).toBeVisible();
});

test("an assignment is completed from the studio draft (fixture lesson)", async ({ page }) => {
  await open(page, `${BASE}/write-a-lesson`);
  await expect(page.locator("[data-placeholder]")).toHaveText(
    "Yer tutucu: bu metni öğretenler ve akademisyenler yazacak.",
  );
  await expect(page.getByRole("button", { name: "Öğreten atölyesini aç" })).toHaveAttribute("href", "/tr/studio");
  const row = page.locator('[data-evidence="lesson"]');
  await row.getByRole("button", { name: "Stüdyo taslağımdan ekle" }).click();
  await expect(row.getByRole("alert")).toHaveText("Bu cihazdaki stüdyoda henüz bir ders taslağı yok.");

  await putKeyval(page, "studio:draft", { lesson: LESSON, messages: [], updatedAt: new Date().toISOString() });
  await row.getByRole("button", { name: "Stüdyo taslağımdan ekle" }).click();
  await expect(row).toHaveAttribute("data-evidence-done", "yes");
  await expect(row.getByText(/kaydına imzalandı/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Kanıtımı inceleme için dışa aktar" })).toBeDisabled();
  await page.getByRole("button", { name: "Metni okudum" }).click();
  await expect(page.getByRole("button", { name: "Kanıtımı inceleme için dışa aktar" })).toBeEnabled();

  await page.getByRole("button", { name: "Metnin imzasını doğrula" }).click();
  await expect(page.locator("[data-text-check]")).toHaveAttribute("data-text-check", "same");
  await expect(page.getByRole("img", { name: "Modül metni, ışık imzası olarak" })).toBeVisible();
});

test("the record moves to another device with its key", async ({ browser }) => {
  const a = await browser.newContext({ acceptDownloads: true });
  const pa = await a.newPage();
  await completePractice(pa);
  await open(pa, "/tr/academy/record");
  await expect(pa.locator("[data-record-warning]")).toContainText(
    "Dışa aktarmadan cihazı kaybedersen kaydı da kaybedersin.",
  );
  // The fingerprint is a hash of the key and arrives a moment after the page.
  await expect(pa.locator("[data-key-fingerprint]").first()).toHaveAttribute("data-key-fingerprint", /^[0-9a-f]{16}$/);
  const fingerprint = await pa.locator("[data-key-fingerprint]").first().getAttribute("data-key-fingerprint");
  const record = await download(pa, () => pa.getByRole("button", { name: "Kaydımı dışa aktar" }).click());
  const key = await download(pa, () => pa.getByRole("button", { name: "Anahtarımı dışa aktar" }).click());
  await a.close();

  const b = await browser.newContext();
  const pb = await b.newPage();
  await open(pb, "/tr/academy/record");
  await pb.locator("[data-record-input]").setInputFiles(record);
  await expect(pb.getByText("Kayıt içe aktarıldı.", { exact: false })).toBeVisible();
  await expect(pb.getByText("Bu kayıt, bu cihazda olmayan bir anahtara ait.", { exact: false })).toBeVisible();
  await pb.locator("[data-key-input]").setInputFiles(key);
  await expect(pb.getByText("Anahtarın içe aktarıldı.")).toBeVisible();
  await expect(pb.locator("[data-key-fingerprint]").first()).toHaveAttribute("data-key-fingerprint", fingerprint!);
  await expect(pb.getByText("2 imzalı kayıt · 0 hakem imzası")).toBeVisible();
  await open(pb, `${BASE}/classroom-practice`);
  await expect(pb.locator('[data-evidence="reflection"]')).toHaveAttribute("data-evidence-done", "yes");
  await b.close();
});

test("a full review round between three devices ends in a self-issued micro-credential", async ({ browser }) => {
  const learner = await browser.newContext({ acceptDownloads: true });
  const page = await learner.newPage();
  await completePractice(page);
  await expect(page.locator("[data-issue]")).toBeDisabled();
  const evidence = await download(page, () =>
    page.getByRole("button", { name: "Kanıtımı inceleme için dışa aktar" }).click(),
  );

  // Nobody reviews their own work.
  await open(page, "/tr/academy/review");
  await page.locator("[data-evidence-input]").setInputFiles(evidence);
  await expect(page.getByText("Bu senin kendi kanıtın. Kimse kendi işini inceleyemez.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Bu kanıtı onaylıyorum: imzala" })).toBeDisabled();

  const first = await reviewIn(browser, evidence, "Rojda");
  const second = await reviewIn(browser, evidence, "Azad");

  await open(page, `${BASE}/classroom-practice`);
  await page.locator("[data-review-input]").setInputFiles(first);
  await expect(page.getByText("Hakemin imzası eklendi.")).toBeVisible();
  await page.locator("[data-review-input]").setInputFiles(first);
  await page.locator("[data-review-input]").setInputFiles(second);
  await expect(page.locator("[data-review-chip]")).toHaveText("Hakem imzası 2 / 2");
  await expect(page.locator('[data-review-verdict="counted"]')).toHaveCount(2);
  await expect(page.getByText("Rojda")).toBeVisible();

  await page.locator("[data-issue]").click();
  await expect(page.locator("[data-credential-ready]")).toBeVisible();
  const file = JSON.parse(
    readFileSync(
      await download(page, () => page.getByRole("button", { name: "Yeterlilik dosyasını indir" }).click()),
      "utf8",
    ),
  );
  expect(file.kind).toBe("academy");
  expect(file.credential.issuer["ext:selfIssued"]).toBe(true);
  expect(file.credential["ext:microCredential"].indicativeCredits.awarded).toBe(false);

  await page.getByRole("button", { name: "Doğrulama sayfasında aç" }).click();
  await page.waitForURL(/\/verify#a=/);
  const status = page.locator("[data-academy-status]");
  await expect(status).toHaveAttribute("data-academy-status", "self-issued");
  await expect(status.locator(".cira-card").first()).not.toHaveClass(/border-success/);
  await expect(status.locator('[data-review-verdict="counted"]')).toHaveCount(2);

  // The same file opened on another device's /verify page.
  const other = await browser.newContext();
  const verifier = await other.newPage();
  await verifier.goto("/verify");
  await verifier
    .locator("[data-academy-file]")
    .setInputFiles({
      name: "credential.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(file)),
    });
  await expect(verifier.locator("[data-academy-status]")).toHaveAttribute("data-academy-status", "self-issued");
  file.credential["ext:microCredential"].learningOutcomes[0] = "Runs a whole school alone.";
  await verifier.goto("/verify");
  await verifier
    .locator("[data-academy-file]")
    .setInputFiles({ name: "forged.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(file)) });
  await expect(verifier.locator("[data-academy-status]")).toHaveAttribute("data-academy-status", "invalid-signature");
  await other.close();
  await learner.close();
});

test("paper mode turns the module into a light page and is remembered", async ({ page }) => {
  await open(page, `${BASE}/helper-translation`);
  const frame = page.locator("[data-academy-paper]");
  await expect(frame).toHaveAttribute("data-academy-paper", "off");
  await page.getByRole("button", { name: "Kâğıt modu" }).click();
  await expect(frame).toHaveAttribute("data-academy-paper", "on");
  await expect(page.getByRole("button", { name: "Kâğıt modu" })).toHaveAttribute("aria-pressed", "true");
  await expect.poll(() => frame.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(247, 245, 239)");
  await open(page, `${BASE}/helper-translation`);
  await expect(frame).toHaveAttribute("data-academy-paper", "on");
});

test("a module page opens again with no network once visited", async ({ page, context }) => {
  const url = `${BASE}/recording-words`;
  await open(page, url);
  await page.waitForFunction(async (u) => !!(await navigator.serviceWorker.ready) && !!(await caches.match(u)), url, {
    timeout: 30_000,
  });
  await scriptsKept(page);
  await context.setOffline(true);
  await open(page, url);
  await expect(page.getByRole("heading", { level: 1, name: /Bir dersin sözcüklerini seslendirmek/ })).toBeVisible();
  await page.getByRole("button", { name: "Metnin imzasını doğrula" }).click();
  await expect(page.locator("[data-text-check]")).toHaveAttribute("data-text-check", "same");
  await context.setOffline(false);
});

test("right to left in Sorani: direction, words and no sideways scrolling", async ({ page }) => {
  await open(page, "/ku-sorani/academy");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("ئەکادیمی");
  await expect(page.locator("[data-honest-line]")).toContainText("واژۆیەک");
  for (const url of [
    "/ku-sorani/academy",
    "/ku-sorani/academy/mother-tongue-teaching/curriculum-sequence",
    "/ku-sorani/academy/record",
    "/ku-sorani/academy/review",
  ]) {
    await open(page, url);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect([url, overflow]).toEqual([url, 0]);
  }
});

for (const url of [
  "/tr/academy",
  "/ku-sorani/academy",
  "/tr/academy/mother-tongue-teaching",
  "/ku-kurmanji/academy/mother-tongue-teaching/peer-review",
  "/ku-sorani/academy/mother-tongue-teaching/write-a-lesson",
  "/tr/academy/record",
  "/fa/academy/review",
]) {
  test(`no serious accessibility problems on ${url}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await open(page, url);
    await page.waitForTimeout(700);
    const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    const serious = results.violations
      .filter((v) => v.impact === "serious" || v.impact === "critical")
      .map((v) => `${v.id}: ${v.nodes.length}× ${v.nodes[0]?.target.join(" ")} — ${v.help}`);
    expect(serious).toEqual([]);
  });
}

test("paper mode keeps the accessibility rules", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, `${BASE}/write-a-lesson`);
  await page.getByRole("button", { name: "Kâğıt modu" }).click();
  // The choice is saved on the device first; then the colours fade. Scan only when both are done.
  await expect(page.locator('[data-academy-paper="on"]')).toBeVisible();
  await page.waitForTimeout(800);
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(
    results.violations
      .filter((v) => v.impact === "serious" || v.impact === "critical")
      .map((v) => `${v.id}: ${v.nodes[0]?.target.join(" ")} — ${v.nodes[0]?.any.map((c) => c.message).join("; ")}`),
  ).toEqual([]);
});
