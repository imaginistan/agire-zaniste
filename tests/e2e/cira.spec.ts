/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { scriptsKept } from "./offline";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import JSZip from "jszip";
import { expect, test, type Page } from "@playwright/test";
import { buildManifest, packageDigest } from "../../src/lib/agir/manifest";
import { isSound, openAgir, packAgir } from "../../src/lib/agir/pack";
import { generateAgirKey, signManifest } from "../../src/lib/agir/sign";

const LESSON_PATH = "content/lessons/ku-kurmanji/reng.json";
const lessonBytes = new Uint8Array(readFileSync(join(process.cwd(), LESSON_PATH)));
const lessonTitle = (JSON.parse(readFileSync(join(process.cwd(), LESSON_PATH), "utf8")) as { title: string }).title;

async function open(page: Page, url: string) {
  await page.goto(url);
  await page.waitForSelector("html[data-hydrated]");
}

/** A signed package with one real lesson, as a teacher's phone would hand it over. */
async function teacherPackage() {
  const files = new Map([[LESSON_PATH, lessonBytes]]);
  const key = await generateAgirKey();
  const envelope = await signManifest(await buildManifest({ title: { tr: "Renkler" }, author: { penName: "Mamoste Stêrk" }, files }), key.privateKey, 3);
  return { zip: Buffer.from(await packAgir(envelope, files)), digest: await packageDigest(envelope.manifest) };
}

const give = (page: Page, name: string, buffer: Buffer) => page.locator('input[type="file"]').setInputFiles({ name, mimeType: "application/zip", buffer });

test("a sound package lights the Çira, shows its seal, survives a reload and can be played", async ({ page }) => {
  const { zip } = await teacherPackage();
  await open(page, "/tr/cira");
  await expect(page.locator("[data-cira]")).toHaveAttribute("data-cira", "waiting");
  await expect(page.getByText("Henüz ateş gelmedi.")).toBeVisible();

  await give(page, "agir.zip", zip);
  await expect(page.locator("[data-cira]")).toHaveAttribute("data-cira", "lit");
  await expect(page.getByText("Ateş tutuştu. 1 ders geldi.")).toBeVisible();
  await expect(page.getByRole("img", { name: "Işık imzası" })).toBeVisible();
  await expect(page.getByText("Bu ateş 3 Çira'dan geçti.").first()).toBeVisible();
  await expect(page.getByText("Gönderen: Mamoste Stêrk · imzalı")).toBeVisible();

  await open(page, "/tr/cira");
  await expect(page.getByText(lessonTitle)).toBeVisible();
  await page.getByRole("button", { name: "Oyna" }).click();
  await expect(page.getByRole("heading", { level: 1, name: lessonTitle })).toBeVisible();
});

test("a package changed on the way leaves the Çira dark and is not kept", async ({ page }) => {
  const { zip } = await teacherPackage();
  const tampered = await JSZip.loadAsync(zip);
  tampered.file(LESSON_PATH, JSON.stringify({ id: "reng", title: "changed on the way" }));
  await open(page, "/tr/cira");
  await give(page, "agir.zip", Buffer.from(await tampered.generateAsync({ type: "uint8array" })));
  await expect(page.locator("[data-cira]")).toHaveAttribute("data-cira", "cold");
  await expect(page.getByText("Bu ateş yolda sönmüş. Yeniden iste.")).toBeVisible();
  await expect(page.getByText("Henüz ateş gelmedi.")).toBeVisible();

  await give(page, "photo.zip", Buffer.from("this is not a zip"));
  await expect(page.getByText("Bu dosya bir ateş paketi değil.")).toBeVisible();
});

test("a lesson saved for offline can be given, and the file is a sound package", async ({ page }) => {
  await open(page, "/tr/learn/ku-kurmanji");
  // Saving is by level now: the first level's button saves every lesson of that level, and that many are given.
  const section = page.locator("[data-offline-level]").first();
  const level = await section.getAttribute("data-offline-level");
  const lessons = await page.locator(`li[data-lesson-id][data-level="${level}"]`).count();
  await section.getByRole("button", { name: "Bu seviyeyi çevrimdışı kullanım için kaydet" }).click();
  await expect(section).toHaveAttribute("data-offline-state", "done", { timeout: 90_000 });

  await open(page, "/tr/cira");
  await expect(page.getByText(`Kaydedilmiş ${lessons} ders yola çıkacak`)).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Ateş ver" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/^agir-[0-9a-f]{8}\.zip$/);
  await expect(page.getByRole("img", { name: "Işık imzası" })).toBeVisible();

  const opened = await openAgir(new Uint8Array(readFileSync(await file.path())));
  expect(opened.ok && isSound(opened)).toBe(true);
  if (opened.ok) {
    expect(opened.signature).toBe("unsigned");
    expect([...opened.files.keys()].filter((p) => p.startsWith("content/lessons/")).length).toBe(lessons);
  }
});

test("Çira works with no network once it has been opened", async ({ page, context }) => {
  const { zip } = await teacherPackage();
  await open(page, "/tr/cira");
  await page.waitForFunction(async () => !!(await navigator.serviceWorker.ready) && !!(await caches.match("/tr/cira")), undefined, { timeout: 30_000 });

  await scriptsKept(page);
  await context.setOffline(true);
  await open(page, "/tr/cira");
  await give(page, "agir.zip", zip);
  await expect(page.getByText("Ateş tutuştu. 1 ders geldi.")).toBeVisible();
  await page.getByRole("button", { name: "Oyna" }).click();
  await expect(page.getByRole("heading", { level: 1, name: lessonTitle })).toBeVisible();
  await context.setOffline(false);
});

test("old /hearth links lead to /cira", async ({ page }) => {
  await page.goto("/ku-sorani/hearth");
  await expect(page).toHaveURL(/\/ku-sorani\/cira$/);
  await page.waitForSelector("html[data-hydrated]");
  await expect(page.getByRole("heading", { level: 1, name: "چرا" })).toBeVisible();
  await expect(page.locator("[data-cira]")).toHaveAttribute("data-cira", "waiting");
});
