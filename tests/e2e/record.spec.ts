/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { compressToBase64Url } from "../../src/credentials/encoding";
import { decodeFromLink } from "../../src/engine/record/selection";
import type { SharedRecord } from "../../src/engine/record/schema";

/**
 * The living record: an honest empty state, a finished lesson appearing by itself, choosing an
 * entry and sharing it as a link, /verify reading it as self-signed (never as a school diploma)
 * and as tampered once changed, and the print view. No server is involved at any step.
 */
async function open(page: Page, url: string) {
  await page.goto(url);
  await page.waitForSelector("html[data-hydrated]");
}

interface Lesson {
  title: string;
  items: { options?: { id: string; text?: string; emoji?: string }[]; correctOptionId?: string }[];
}

async function playLesson(page: Page, request: APIRequestContext, language: string, id: string) {
  const lesson = (await (await request.get(`/content/lessons/${language}/${id}.json`)).json()) as Lesson;
  await open(page, `/tr/learn/${language}/${id}`);
  for (const card of lesson.items) {
    if (!card.options) {
      await page.getByRole("button", { name: /Sonraki/ }).click();
      continue;
    }
    const correct = card.options.find((o) => o.id === card.correctOptionId)!;
    await page.getByRole("button", { name: correct.text ?? correct.emoji!, exact: true }).click();
    await page.getByRole("button", { name: /Sonraki/ }).click();
  }
  await expect(page.getByText("Ders bitti!")).toBeVisible();
  // The result is written to IndexedDB as the lesson ends; wait until it is there before leaving.
  await expect(page.locator("[data-completed][data-saved]")).toBeVisible();
  return lesson;
}

test("an empty record says so plainly", async ({ page }) => {
  await open(page, "/tr/record");
  await expect(page.getByRole("heading", { level: 1, name: "Öğrenim kaydım" })).toBeVisible();
  await expect(page.getByText("Yaptıklarından oluşan, seninle büyüyen kayıt.")).toBeVisible();
  await expect(page.locator("[data-record-view]")).toHaveAttribute("data-record-state", "empty", { timeout: 15_000 });
  await expect(page.getByText("Kaydın henüz boş")).toBeVisible();
  await expect(page.locator("[data-record-entry]")).toHaveCount(0);
});

test("a finished lesson appears, is shared as a link, verifies as self-signed, and a changed link is caught", async ({
  page,
  request,
}) => {
  const lesson = await playLesson(page, request, "ku-kurmanji", "reng");

  await open(page, "/tr/record");
  await expect(page.locator("[data-record-view]")).toHaveAttribute("data-record-state", "filled", { timeout: 15_000 });
  const entry = page.locator("[data-record-entry='lesson']");
  await expect(entry).toHaveCount(1);
  await expect(entry.getByText(lesson.title, { exact: true })).toBeVisible();
  await expect(entry.getByText("Öğrendim")).toBeVisible();
  await expect(entry.getByText("Yalnızca senin imzan var")).toBeVisible();
  // Nothing about how well: no stars and no score are shown or stored in the entry.
  await expect(entry.getByLabel("3/3")).toHaveCount(0);

  // Visiting again records nothing new (collection is idempotent).
  await open(page, "/tr/record");
  await expect(page.locator("[data-record-view]")).toHaveAttribute("data-record-state", "filled", { timeout: 15_000 });
  await expect(page.locator("[data-record-entry]")).toHaveCount(1);

  // Filters by kind.
  await page.locator("[data-record-filter='made']").click();
  await expect(page.locator("[data-record-entry]")).toHaveCount(0);
  await page.locator("[data-record-filter='learned']").click();
  await expect(page.locator("[data-record-entry]")).toHaveCount(1);

  // The entry opens to its evidence and signatures.
  await entry.locator("[data-record-details] summary").click();
  await expect(entry.locator("[data-evidence-hash]")).toHaveText(/^[0-9a-f]{64}$/);

  // Nothing is chosen until the person chooses it.
  await expect(page.locator("[data-chosen-count]")).toHaveAttribute("data-chosen-count", "0");
  await expect(page.getByRole("button", { name: "Doğrulama bağlantısı oluştur" })).toBeDisabled();
  await page.locator("[data-record-choose]").check();
  await expect(page.locator("[data-chosen-count]")).toHaveAttribute("data-chosen-count", "1");
  await page.getByLabel(/Paylaştığında görünecek ad/).fill("Hêvî");
  await page.getByRole("button", { name: "Doğrulama bağlantısı oluştur" }).click();
  const link = await page.locator("[data-record-link] input").inputValue();
  expect(link).toMatch(/\/verify#r=[A-Za-z0-9_-]+$/);

  await page.goto(link);
  await expect(page.locator("[data-record-status]")).toHaveAttribute("data-record-status", "self-signed", {
    timeout: 15_000,
  });
  await expect(page.getByText(/Not issued by a school|Bir okul tarafından verilmedi/)).toBeVisible();
  await expect(page.getByText(/^Valid/)).toHaveCount(0);
  await expect(page.getByText("Hêvî")).toBeVisible();
  await expect(page.getByText(lesson.title, { exact: true })).toBeVisible();

  // The same link with one changed word in the entry is caught.
  const shared = (await decodeFromLink(link.split("#r=")[1])) as SharedRecord;
  shared.entries[0].title.text = `${shared.entries[0].title.text} (advanced)`;
  await page.goto(`/verify#r=${await compressToBase64Url(JSON.stringify(shared))}`);
  await expect(page.locator("[data-record-status]")).toHaveAttribute("data-record-status", "tampered", {
    timeout: 15_000,
  });
  await expect(page.locator("[data-verified-entry='broken']")).toHaveCount(1);
});

test("the print view lists the chosen works with a code to check them", async ({ page, request }) => {
  await playLesson(page, request, "ku-kurmanji", "reng");
  await open(page, "/tr/record");
  await expect(page.locator("[data-record-view]")).toHaveAttribute("data-record-state", "filled", { timeout: 15_000 });
  await page.locator("[data-record-choose]").first().check();
  await page.getByRole("button", { name: "Yazdırma görünümü" }).click();
  const sheet = page.locator("[data-record-print]");
  await expect(sheet).toBeVisible();
  await expect(sheet.getByRole("heading", { name: "Çalışmalar kaydı" })).toBeVisible();
  await expect(sheet.getByText("Ad verilmedi")).toBeVisible();
  await expect(sheet.getByText(/Yalnızca kişinin kendi imzası/)).toBeVisible();
  await expect(sheet.getByAltText("İmzaları denetlemek için tara")).toBeVisible();
  await expect(sheet.getByText(/Diploma, derece ya da yeterlilik değildir/)).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-print", "record");
  await page.emulateMedia({ media: "print" });
  await expect(sheet).toBeVisible();
  await page.emulateMedia({ media: "screen" });
  await page.getByRole("button", { name: "Yazdırma görünümünü kapat" }).click();
  await expect(page.locator("html")).not.toHaveAttribute("data-print", "record");
});
