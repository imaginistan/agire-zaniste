/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import type { PathFile } from "../../src/engine/guided-path";
import { pathLink } from "../../src/engine/path-link";

/**
 * The learning path (docs/DECISIONS.md #70): an adult builds a path from existing content and an
 * own task, the learner follows it on one calm screen, and the entrance offers to continue it.
 */

async function open(page: Page, url: string) {
  await page.goto(url);
  await page.waitForSelector("html[data-hydrated]");
}

async function serious(page: Page) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.waitForTimeout(500);
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  return results.violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => `${v.id} (${v.impact}): ${v.nodes.length}× — ${v.nodes[0]?.target.join(" ")} — ${v.help}`);
}

/** Makes a path as an adult would: name, learner, language, a lesson, a book and an own task. */
async function build(page: Page, locale = "tr") {
  await open(page, `/${locale}/path`);
  await page.locator("[data-path-name]").fill("İlk hafta");
  await page.locator("[data-path-learner]").fill("Elif");
  await page.locator("[data-path-language]").selectOption("ku-kurmanji");
  await page.locator("[data-path-create]").click();
  await expect(page).toHaveURL(/\/path\/p-[0-9a-f]{16}\/edit$/);
  await page.waitForSelector("[data-path-editor]");
  const id = new URL(page.url()).pathname.split("/")[3];

  await page.locator('[data-choice="lesson:ku-kurmanji/reng"] [data-choice-add]').click();
  await expect(page.locator("[data-path-steps] li")).toHaveCount(1);
  await page.locator('[data-source="book"]').click();
  await page.locator('[data-choice="book:ku-kurmanji/robot-u-tov"] [data-choice-add]').click();
  await page.locator('[data-source="task"]').click();
  await page.locator("[data-path-task-text]").fill("Dışarı çık, ağaçları say.");
  await page.locator("[data-path-task-add]").click();
  await expect(page.locator("[data-path-steps] li")).toHaveCount(3);
  return id;
}

test("an adult builds a path, the learner follows it to a quiet end, and it is still there after a reload", async ({ page }) => {
  const id = await build(page);
  const kinds = () => page.locator("[data-path-steps] li").evaluateAll((items) => items.map((li) => li.getAttribute("data-step")));
  expect(await kinds()).toEqual(["lesson", "book", "task"]);

  // Reorder: the task goes first, then back to the end; a step can be removed.
  await page.locator('[data-path-steps] li[data-step="task"] [data-step-up]').click();
  await page.locator('[data-path-steps] li[data-step="task"] [data-step-up]').click();
  await expect.poll(kinds).toEqual(["task", "lesson", "book"]);
  await page.locator('[data-path-steps] li[data-step="task"] [data-step-down]').click();
  await page.locator('[data-path-steps] li[data-step="task"] [data-step-down]').click();
  await expect.poll(kinds).toEqual(["lesson", "book", "task"]);
  await page.locator('[data-path-steps] li[data-step="book"] [data-step-remove]').click();
  await expect.poll(kinds).toEqual(["lesson", "task"]);
  await page.locator('[data-source="book"]').click();
  await page.locator('[data-choice="book:ku-kurmanji/robot-u-tov"] [data-choice-add]').click();
  await expect.poll(kinds).toEqual(["lesson", "task", "book"]);
  await page.locator('[data-path-steps] li[data-step="book"] [data-step-up]').click();
  await expect.poll(kinds).toEqual(["lesson", "book", "task"]);

  // The learner's screen: the lesson first, with one control to open it.
  await page.locator("[data-path-follow-link]").click();
  await expect(page).toHaveURL(new RegExp(`/tr/path/${id}$`));
  await expect(page.locator("[data-path-current=lesson]")).toBeVisible();
  await expect(page.locator("main h1")).toHaveText("İlk hafta");
  await expect(page.locator("[data-path-open-step]")).toHaveAttribute("href", "/tr/learn/ku-kurmanji/reng");
  await expect(page.getByText("Elif için")).toBeVisible();

  // Opening goes to the existing lesson page; coming back, the step is still the one to do, and is marked done.
  await page.locator("[data-path-open-step]").click();
  await expect(page).toHaveURL(/\/tr\/learn\/ku-kurmanji\/reng$/);
  await page.goBack();
  await page.waitForSelector("[data-path-follow]");
  await expect(page.locator("[data-path-current=lesson]")).toBeVisible();
  await page.locator("[data-path-done]").click();
  await expect(page.locator("[data-path-current=book]")).toBeVisible();
  await expect(page.locator('[data-path-steps] li[data-step="lesson"]')).toHaveAttribute("data-done", "true");
  await expect(page.locator("[data-path-announce]")).toContainText("Sıradaki");

  await page.locator("[data-path-done]").click();
  // An own task shows its words and one control: done. It has nothing to open.
  await expect(page.locator("[data-path-current=task]")).toBeVisible();
  await expect(page.locator("[data-path-current=task]")).toContainText("Dışarı çık, ağaçları say.");
  await expect(page.locator("[data-path-open-step]")).toHaveCount(0);

  // It is still there after a reload, at the same step.
  await page.reload();
  await page.waitForSelector("html[data-hydrated]");
  await expect(page.locator("[data-path-current=task]")).toBeVisible();

  await page.locator("[data-path-done]").click();
  await expect(page.locator("[data-path-complete]")).toBeVisible();
  await expect(page.locator("[data-path-complete]")).toContainText("Yol bitti.");
  await expect(page.locator("[data-path-complete] h2")).toBeFocused();
  // Quiet: no score, no percentage, no streak words, only a count.
  await expect(page.locator("main")).not.toContainText(/%|puan|seri|rozet/i);
  await expect(page.getByText("3 adımdan 3 tamam")).toBeVisible();

  // A finished step can be taken back, and the path can be walked again.
  await page.locator('[data-path-steps] li[data-step="task"] [data-step-undo]').click();
  await expect(page.locator("[data-path-current=task]")).toBeVisible();
  await page.locator("[data-path-done]").click();
  await page.locator("[data-path-restart]").click();
  await expect(page.locator("[data-path-current=lesson]")).toBeVisible();
  await expect(page.locator('[data-path-steps] li[data-done="true"]')).toHaveCount(0);
});

test("the entrance offers to continue an unfinished path, and shows nothing when there is none", async ({ page }) => {
  await open(page, "/tr");
  await expect(page.locator("[data-path-entry]")).toHaveCount(0);

  const id = await build(page);
  await open(page, "/tr");
  const entry = page.locator("[data-path-entry] a");
  await expect(entry).toHaveText("Yola devam et: İlk hafta");
  await expect(entry).toHaveAttribute("href", `/tr/path/${id}`);
  // Nothing else on the entrance moved: the five gates and the search band are still there.
  await expect(page.locator(".stage .gate")).toHaveCount(5);
  await expect(page.locator("#kok-q")).toBeVisible();

  // A finished path is not offered any more.
  await open(page, `/tr/path/${id}`);
  for (let i = 0; i < 3; i++) await page.locator("[data-path-done]").click();
  await expect(page.locator("[data-path-complete]")).toBeVisible();
  await open(page, "/tr");
  await expect(page.locator("[data-path-entry]")).toHaveCount(0);
});

test("the Teach gate names the path, and the path pages show that gate in the trail", async ({ page }) => {
  await open(page, "/tr/gate/teach");
  await expect(page.locator("main [data-place='/path'] a")).toHaveAttribute("href", "/tr/path");
  await page.locator("main [data-place='/path'] a").click();
  await expect(page).toHaveURL(/\/tr\/path$/);
  await expect(page.locator("[data-trail-gate=teach]")).toBeVisible();
  await expect(page.locator("main h1")).toContainText("Öğrenim yolu");
});

test("a path is saved to a file without the learner's name, and opens as a new path with nothing done", async ({ page }) => {
  await build(page);
  const download = page.waitForEvent("download");
  await page.locator("[data-path-export]").click();
  const file = await download;
  expect(file.suggestedFilename()).toBe("ilk-hafta.agir-path.json");
  const text = await (await import("node:fs/promises")).readFile((await file.path())!, "utf8");
  expect(text).not.toContain("Elif");
  expect(text).not.toContain("doneAt");
  const parsed = JSON.parse(text);
  expect(parsed).toMatchObject({ format: "agir-path", version: 1, title: "İlk hafta", language: "ku-kurmanji" });
  expect(parsed.steps.map((s: { kind: string }) => s.kind)).toEqual(["lesson", "book", "task"]);

  await open(page, "/tr/path");
  await page.locator("[data-path-import]").setInputFiles({ name: "yol.json", mimeType: "application/json", buffer: Buffer.from(text) });
  await expect(page).toHaveURL(/\/tr\/path\/p-[0-9a-f]{16}\/edit$/);
  await expect(page.locator("[data-path-steps] li")).toHaveCount(3);
  await expect(page.locator("[data-path-learner]")).toHaveValue("");

  await open(page, "/tr/path");
  await page.locator("[data-path-import]").setInputFiles({ name: "x.json", mimeType: "application/json", buffer: Buffer.from('{"nope":1}') });
  await expect(page.locator("[data-path-status]")).toHaveText("Bu bir yol dosyası değil.");
});

test("a path can be deleted after a question, and a path that is not on this device says so", async ({ page }) => {
  await build(page);
  await page.locator("[data-path-delete]").click();
  await expect(page.locator("[data-path-delete-confirm]")).toBeVisible();
  await page.locator("[data-path-delete-confirm] button", { hasText: "Vazgeç" }).click();
  await expect(page.locator("[data-path-delete-confirm]")).toHaveCount(0);
  await page.locator("[data-path-delete]").click();
  await page.locator("[data-path-delete-yes]").click();
  await expect(page).toHaveURL(/\/tr\/path$/);
  await expect(page.locator("[data-path-empty]")).toBeVisible();

  await open(page, "/tr/path/p-0123456789abcdef");
  await expect(page.locator("[data-path-missing]")).toContainText("Bu yol bu cihazda yok.");
  await open(page, "/tr/path/p-0123456789abcdef/edit");
  await expect(page.locator("[data-path-missing]")).toBeVisible();
});

test("the details can be changed, and the number of steps has a limit that is said in words", async ({ page }) => {
  await build(page);
  await page.locator("[data-path-details] [data-path-name]").fill("Yeni ad");
  await page.locator("[data-path-learner]").fill("");
  await page.locator("[data-path-save]").click();
  await expect(page.locator("[data-path-status]")).toHaveText("Kaydedildi.");
  await expect(page.locator("main h1")).toHaveText("Yeni ad");
  await page.locator("[data-path-details] [data-path-name]").fill("   ");
  await page.locator("[data-path-save]").click();
  await expect(page.locator("[data-path-status]")).toHaveText("Önce bir şey yaz.");
  await page.reload();
  await page.waitForSelector("[data-path-editor]");
  await expect(page.locator("main h1")).toHaveText("Yeni ad");

  await page.locator('[data-source="task"]').click();
  for (let i = 0; i < 27; i++) {
    await page.locator("[data-path-task-text]").fill(`Görev ${i}`);
    await page.locator("[data-path-task-add]").click();
    await expect(page.locator("[data-path-steps] li")).toHaveCount(4 + i);
  }
  await expect(page.locator("[data-path-full]")).toContainText("30");
  await expect(page.locator("[data-path-task-add]")).toBeDisabled();
});

for (const [locale, dir] of [["ku-kurmanji", "ltr"], ["ar", "rtl"]] as const) {
  test(`${locale}: the builder and the learner's screen read in the interface language, ${dir}`, async ({ page }) => {
    const id = await build(page, locale);
    await expect(page.locator("html")).toHaveAttribute("dir", dir);
    await page.goto(`/${locale}/path/${id}`);
    await page.waitForSelector("[data-path-current]");
    await expect(page.locator("[data-path-current]")).toBeVisible();
    // Every word on the page comes from the message files: no key shows through.
    await expect(page.locator("main")).not.toContainText(/\bpath\.[a-zA-Z.]+/);
    const box = await page.locator("[data-path-done]").boundingBox();
    expect(box!.height).toBeGreaterThanOrEqual(44);
    const width = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
    expect(width[0]).toBeLessThanOrEqual(width[1]);
  });
}

test("no serious accessibility problems on the hub, the builder and the learner's screen; targets are 44 px", async ({ page }) => {
  const id = await build(page);
  expect(await serious(page)).toEqual([]);
  await open(page, "/tr/path");
  expect(await serious(page)).toEqual([]);
  await open(page, `/tr/path/${id}`);
  await page.waitForSelector("[data-path-current]");
  expect(await serious(page)).toEqual([]);

  const small = await page.locator("main button, main a").evaluateAll((els) =>
    els
      .map((el) => ({ box: el.getBoundingClientRect(), text: (el.textContent ?? "").trim().slice(0, 30), inline: getComputedStyle(el).display === "inline" }))
      .filter((e) => e.box.width > 0 && !e.inline && e.box.height < 43.5)
      .map((e) => `${e.text} ${Math.round(e.box.height)}`),
  );
  expect(small).toEqual([]);
  await page.locator("[data-path-done]").click();
  await page.locator("[data-path-done]").click();
  await page.locator("[data-path-done]").click();
  await expect(page.locator("[data-path-complete]")).toBeVisible();
  expect(await serious(page)).toEqual([]);
  await open(page, `/tr/path/${id}/edit`);
  expect(await serious(page)).toEqual([]);
});

test("the keyboard alone can follow a path", async ({ page }) => {
  const id = await build(page);
  await open(page, `/tr/path/${id}`);
  await page.locator("[data-path-done]").focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("[data-path-current=book]")).toBeVisible();
  await expect(page.locator("[data-path-current] h2")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.locator("[data-path-open-step]")).toBeFocused();
});

/* ------------------------------------------------------------ a path in a link (DECISIONS #73) */

const LINK_FILE: PathFile = {
  format: "agir-path",
  version: 1,
  title: "Hefteya yekem",
  language: "ku-kurmanji",
  steps: [
    { kind: "lesson", language: "ku-kurmanji", ref: "reng" },
    { kind: "book", language: "ku-kurmanji", ref: "robot-u-tov" },
    { kind: "task", text: "Dışarı çık, ağaçları say." },
  ],
};

/** The link as the MCP server hands it out; the page is opened by its address, fragment included. */
function linkFor(file: PathFile, locale = "tr"): string {
  const made = pathLink(file, "http://localhost:3000", locale);
  if (!made.ok) throw new Error("link too long");
  return made.url.replace("http://localhost:3000", "");
}

test.describe("a path opened from a link", () => {
  test("shows a preview with the real titles, saves nothing until it is added, then opens the follow page", async ({ page }) => {
    await open(page, linkFor(LINK_FILE));
    const preview = page.locator("[data-path-open-preview]");
    await expect(preview).toBeVisible();
    await expect(page.locator("[data-path-open-title]")).toHaveText("Hefteya yekem");
    const steps = page.locator("[data-path-open-steps] li");
    await expect(steps).toHaveCount(3);
    await expect(steps.nth(0)).toContainText("Reng");
    await expect(steps.nth(1)).toContainText("Robot û tov");
    await expect(steps.nth(2)).toContainText("Dışarı çık, ağaçları say.");
    await expect(page.locator('[data-available="false"]')).toHaveCount(0);

    // The fragment is gone from the address bar as soon as the page has read it.
    expect(new URL(page.url()).hash).toBe("");
    expect(page.url()).toMatch(/\/tr\/path\/open$/);

    // Nothing was saved by looking at it.
    await open(page, "/tr/path");
    await expect(page.locator("[data-path-empty]")).toBeVisible();

    await open(page, linkFor(LINK_FILE));
    await page.locator("[data-path-open-add]").click();
    await expect(page).toHaveURL(/\/tr\/path\/p-[0-9a-f]{16}$/);
    await page.waitForSelector("[data-path-follow]");
    await expect(page.locator("main h1")).toHaveText("Hefteya yekem");
    await expect(page.locator("[data-path-steps] li")).toHaveCount(3);
    await expect(page.locator("[data-path-current=lesson]")).toBeVisible();

    // It is a path like any other, with no learner label, and it is in the list.
    await open(page, "/tr/path");
    await expect(page.locator("[data-path]")).toHaveCount(1);
    await expect(page.locator("[data-path]")).not.toContainText("için");
  });

  test("a step that is not in this school is shown as unavailable, and only the others are added", async ({ page }) => {
    const file: PathFile = { ...LINK_FILE, steps: [{ kind: "lesson", language: "ku-kurmanji", ref: "no-such-lesson" }, ...LINK_FILE.steps, { kind: "video", ref: "no-such-film" }] };
    await open(page, linkFor(file));
    await expect(page.locator('[data-path-open-steps] li[data-available="false"]')).toHaveCount(2);
    await expect(page.locator('[data-path-open-steps] li[data-available="false"]').first()).toContainText("Bu, okulun bu kopyasında yok.");
    await expect(page.locator("[data-path-open-some]")).toContainText("2");
    await page.locator("[data-path-open-add]").click();
    await expect(page).toHaveURL(/\/tr\/path\/p-[0-9a-f]{16}$/);
    await page.waitForSelector("[data-path-follow]");
    await expect(page.locator("[data-path-steps] li")).toHaveCount(3);
    await expect(page.locator('[data-path-steps] li[data-step="lesson"]')).toContainText("Reng");
  });

  test("when no step is available there is nothing to add", async ({ page }) => {
    const file: PathFile = { ...LINK_FILE, steps: [{ kind: "lesson", language: "ku-kurmanji", ref: "no-such-lesson" }, { kind: "video", ref: "no-such-film" }] };
    await open(page, linkFor(file));
    await expect(page.locator("[data-path-open-none]")).toBeVisible();
    await expect(page.locator("[data-path-open-add]")).toHaveCount(0);
    await expect(page.locator("[data-path-open-back]")).toHaveAttribute("href", "/tr/path");
  });

  test("text from the link is shown as text, never as markup", async ({ page }) => {
    const file: PathFile = { ...LINK_FILE, title: "<img src=x onerror=window.__pwned=1>", steps: [{ kind: "task", text: "<script>window.__pwned=1</script><b>x</b>" }] };
    await open(page, linkFor(file));
    await expect(page.locator("[data-path-open-title]")).toHaveText("<img src=x onerror=window.__pwned=1>");
    await expect(page.locator("[data-path-open-steps]")).toContainText("<script>window.__pwned=1</script><b>x</b>");
    await expect(page.locator("main img, main b, main script")).toHaveCount(0);
    expect(await page.evaluate(() => (window as unknown as { __pwned?: number }).__pwned)).toBeUndefined();
  });

  test("a link that holds no path shows a calm message and a way back", async ({ page }) => {
    const bad = [
      "/tr/path/open#p=this*is*not*base64",
      "/tr/path/open#p=" + Buffer.from("not json at all").toString("base64url"),
      "/tr/path/open#p=" + Buffer.from(JSON.stringify({ format: "agir-path", version: 1, title: "x", language: "tr", steps: Array.from({ length: 31 }, () => ({ kind: "task", text: "x" })) })).toString("base64url"),
      "/tr/path/open#p=",
      "/tr/path/open",
    ];
    for (const url of bad) {
      await open(page, url);
      const box = page.locator("[data-path-open-bad]");
      await expect(box).toBeVisible();
      await expect(box.locator("h1")).toHaveText("Bu bağlantıda bir öğrenim yolu yok");
      await expect(box.locator("[data-path-open-back]")).toHaveAttribute("href", "/tr/path");
      await expect(page.locator("main")).not.toContainText(/Error|undefined|SyntaxError|ZodError|at \w+/);
      await expect(page.locator("[data-path-open-add]")).toHaveCount(0);
      expect(new URL(page.url()).hash).toBe("");
    }
    // Nothing was saved by any of them.
    await open(page, "/tr/path");
    await expect(page.locator("[data-path-empty]")).toBeVisible();
  });

  test("a second link pasted into the open page replaces the first preview", async ({ page }) => {
    await open(page, linkFor(LINK_FILE));
    await expect(page.locator("[data-path-open-title]")).toHaveText("Hefteya yekem");
    const other = linkFor({ ...LINK_FILE, title: "Ya duyem" });
    await page.evaluate((hash) => (window.location.hash = hash), other.slice(other.indexOf("#")));
    await expect(page.locator("[data-path-open-title]")).toHaveText("Ya duyem");
    expect(new URL(page.url()).hash).toBe("");
  });

  test("the device limit of 50 paths is said in words and nothing is dropped", async ({ page }) => {
    await open(page, "/tr/path");
    // Fill the store through the page's own key in IndexedDB.
    await page.evaluate(
      () =>
        new Promise<void>((resolve, reject) => {
          const request = indexedDB.open("keyval-store");
          request.onerror = () => reject(request.error);
          request.onsuccess = () => {
            const db = request.result;
            const list = Array.from({ length: 50 }, (_, i) => ({
              schemaVersion: 1,
              id: `p-full${String(i).padStart(4, "0")}`,
              title: `Yol ${i}`,
              language: "ku-kurmanji",
              createdAt: 1,
              updatedAt: 1,
              steps: [],
            }));
            const tx = db.transaction("keyval", "readwrite");
            tx.objectStore("keyval").put(list, "guided-paths");
            tx.oncomplete = () => resolve();
            tx.onerror = () => reject(tx.error);
          };
        }),
    );
    await open(page, linkFor(LINK_FILE));
    await expect(page.locator("[data-path-open-full]")).toContainText("Bu cihazda zaten 50 yol var.");
    await expect(page.locator("[data-path-open-add]")).toHaveCount(0);
  });

  for (const [locale, rtl] of [
    ["ku-kurmanji", false],
    ["ar", true],
  ] as const) {
    test(`renders in ${locale} without raw message keys${rtl ? ", right to left" : ""}`, async ({ page }) => {
      const file: PathFile = { ...LINK_FILE, steps: [...LINK_FILE.steps, { kind: "video", ref: "no-such-film" }] };
      await open(page, linkFor(file, locale));
      await expect(page.locator("[data-path-open-preview]")).toBeVisible();
      await expect(page.locator("html")).toHaveAttribute("dir", rtl ? "rtl" : "ltr");
      await expect(page.locator("[data-path-open-add]")).toBeVisible();
      await expect(page.locator("main")).not.toContainText(/\bpath\.[a-z]+(\.[a-zA-Z]+)*\b/);
      await expect(page.locator("main")).not.toContainText(/\{\w+\}/);
      const added = await page.locator("[data-path-open-add]").innerText();
      expect(added.trim().length).toBeGreaterThan(0);
      const width = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
      expect(width[0]).toBeLessThanOrEqual(width[1]);

      await open(page, `/${locale}/path/open#p=zzz*`);
      await expect(page.locator("[data-path-open-bad] h1")).toHaveText(locale === "ar" ? "هذا الرابط لا يحمل مسار تعلّم" : "Di vê girêdanê de rêyeke hînbûnê tune ye");
      await expect(page.locator("main")).not.toContainText(/\bpath\.[a-z]+(\.[a-zA-Z]+)*\b/);
    });
  }

  test("the preview, the message and the open page have no serious accessibility problems, and targets are 44 px", async ({ page }) => {
    await open(page, linkFor({ ...LINK_FILE, steps: [...LINK_FILE.steps, { kind: "video", ref: "no-such-film" }] }));
    await expect(page.locator("[data-path-open-preview]")).toBeVisible();
    expect(await serious(page)).toEqual([]);
    const small = await page.locator("main button, main a").evaluateAll((els) =>
      els
        .map((el) => ({ box: el.getBoundingClientRect(), text: (el.textContent ?? "").trim().slice(0, 30), inline: getComputedStyle(el).display === "inline" }))
        .filter((e) => e.box.width > 0 && !e.inline && e.box.height < 43.5)
        .map((e) => `${e.text} ${Math.round(e.box.height)}`),
    );
    expect(small).toEqual([]);
    await open(page, "/tr/path/open#p=bad*");
    await expect(page.locator("[data-path-open-bad]")).toBeVisible();
    expect(await serious(page)).toEqual([]);
  });

  test("'Copy link' in the builder gives a link that opens to the same preview, without the learner's name", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await build(page);
    await page.locator("[data-path-copy-link]").click();
    await expect(page.locator("[data-path-link-status]")).toHaveText("Bağlantı kopyalandı.");
    const link = await page.evaluate(() => navigator.clipboard.readText());
    expect(link).toMatch(/^http:\/\/localhost:3000\/tr\/path\/open#p=[A-Za-z0-9_-]+$/);
    expect(link.length).toBeLessThanOrEqual(8000);
    const payload = Buffer.from(link.split("#p=")[1], "base64url").toString("utf8");
    expect(payload).not.toContain("Elif");
    expect(JSON.parse(payload)).toMatchObject({ format: "agir-path", version: 1, title: "İlk hafta", language: "ku-kurmanji" });

    await open(page, link);
    await expect(page.locator("[data-path-open-title]")).toHaveText("İlk hafta");
    const steps = page.locator("[data-path-open-steps] li");
    await expect(steps).toHaveCount(3);
    await expect(steps.nth(0)).toContainText("Reng");
    await expect(steps.nth(1)).toContainText("Robot û tov");
    await expect(steps.nth(2)).toContainText("Dışarı çık, ağaçları say.");
  });

  test("where the clipboard is not available the link is shown in a field to copy by hand", async ({ page }) => {
    await build(page);
    await page.evaluate(() => Object.defineProperty(navigator, "clipboard", { value: { writeText: () => Promise.reject(new Error("no")) }, configurable: true }));
    await page.locator("[data-path-copy-link]").click();
    const field = page.locator("[data-path-link-field]");
    await expect(field).toBeVisible();
    await expect(field).toHaveAttribute("readonly", "");
    await expect(page.locator("[data-path-link-status]")).toContainText("kopyalama çalışmadı");
    await open(page, await field.inputValue());
    await expect(page.locator("[data-path-open-title]")).toHaveText("İlk hafta");
  });

  test("a path too long for a link says so and points to the file", async ({ page }) => {
    await build(page);
    await page.locator('[data-source="task"]').click();
    for (let i = 0; i < 27; i++) {
      await page.locator("[data-path-task-text]").fill(`${i} ${"ğ".repeat(190)}`);
      await page.locator("[data-path-task-add]").click();
      await expect(page.locator("[data-path-steps] li")).toHaveCount(4 + i);
    }
    await page.locator("[data-path-copy-link]").click();
    await expect(page.locator("[data-path-link-status]")).toHaveText("Bu yol bağlantı için çok uzun. Onun yerine dosyaya kaydet.");
    await expect(page.locator("[data-path-link-field]")).toHaveCount(0);
    await expect(page.locator("[data-path-export]")).toBeVisible();
  });
});
