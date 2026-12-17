/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { scriptsKept } from "./offline";
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

/** Static HTML arrives before React is interactive; wait for the hydration marker set by the app shell. */
async function open(page: Page, url: string) {
  await page.goto(url);
  await page.waitForSelector("html[data-hydrated]");
}

interface Lesson {
  title: string;
  items: { prompt: { text?: string }; options?: { id: string; text?: string; emoji?: string }[]; correctOptionId?: string; storyPages?: unknown[] }[];
}

test("a child can play a vocabulary lesson to the end and earn three stars", async ({ page, request }) => {
  const lesson = (await (await request.get("/content/lessons/ku-kurmanji/reng.json")).json()) as Lesson;
  await open(page, "/tr/learn/ku-kurmanji/reng");
  await expect(page.getByRole("heading", { level: 1, name: lesson.title })).toBeVisible();

  for (const card of lesson.items) {
    const correct = card.options!.find((o) => o.id === card.correctOptionId)!;
    await page.getByRole("button", { name: correct.text ?? correct.emoji!, exact: true }).click();
    await expect(page.getByText("Aferin!")).toBeVisible();
    await page.getByRole("button", { name: /Sonraki/ }).click();
  }

  await expect(page.getByText("Ders bitti!")).toBeVisible();
  await expect(page.getByLabel("3/3")).toBeVisible();
  // The result is written to IndexedDB as the lesson ends; leaving before it is there would lose it.
  await expect(page.locator("[data-completed][data-saved]")).toBeVisible();

  // Progress is persisted on the device: the lesson list shows the stars.
  await open(page, "/tr/learn/ku-kurmanji");
  await expect(page.getByLabel("3/3").first()).toBeVisible();
});

test("the Sorani interface renders right-to-left and the PWA manifest is served", async ({ page, request }) => {
  await open(page, "/ku-sorani");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  const manifest = await (await request.get("/manifest.webmanifest")).json();
  expect(manifest.display).toBe("standalone");
  expect(manifest.icons.length).toBeGreaterThan(0);
});

test("the studio builds a lesson from structured input and shows a playable preview", async ({ page, request }) => {
  await open(page, "/tr/studio");
  // A server without ACCESS_CODE or STUDIO_CODE serves no studio: the workshop says so and builds on the device.
  const { studio } = (await (await request.get("/api/studio/status")).json()) as { studio: string };
  if (studio === "not-configured") await expect(page.locator("[data-studio-access='not-configured']")).toBeVisible();
  await page.getByPlaceholder(/Dersini anlat/).fill("Reng\nsor = kırmızı = 🔴\nkesk = yeşil = 🟢\nşîn = mavi = 🔵");
  await page.getByRole("button", { name: "Gönder", exact: true }).click();
  await expect(page.locator("[data-mark=\"done\"]", { hasText: /^Reng — / })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole("heading", { level: 1, name: "Reng" })).toBeVisible();

  // Publishing asks how the teacher appears in permanent records and needs explicit consent.
  await page.getByRole("radio", { name: /Öğretenler kolektifi/ }).check();
  await expect(page.getByText(/öğretenler kolektifi/).first()).toBeVisible();
  // A server with a GitHub key offers "publish", one without offers the zip download. The
  // consent gate is the same for both, so the test follows what this server says it has and
  // never presses the button (a real key would open a real pull request).
  const { github } = (await (await request.get("/api/studio/status")).json()) as { github: boolean };
  const handOver = page.getByRole("button", { name: github ? "Onayla ve yayınla" : /ZIP|zip|indir/i });
  await page.getByRole("checkbox", { name: /CC BY-SA/ }).check();
  await expect(handOver).toBeDisabled();
  await page.getByRole("checkbox", { name: /kalıcıdır/ }).check();
  await expect(handOver).toBeEnabled();
});

test("a lesson saved for offline use (its whole level at once) still plays in airplane mode", async ({ page, context }) => {
  await open(page, "/tr/learn/ku-kurmanji");
  await page.evaluate(() => navigator.serviceWorker.ready);
  const hejmar = page.locator("li[data-lesson-id=hejmar]");
  // A lesson row has no button of its own; its level section has the one button that saves the level.
  await expect(page.locator("li[data-lesson-id] button")).toHaveCount(0);
  const level = await hejmar.getAttribute("data-level");
  const section = page.locator(`[data-offline-level="${level}"]`);
  await section.getByRole("button", { name: "Bu seviyeyi çevrimdışı kullanım için kaydet" }).click();
  await expect(section).toHaveAttribute("data-offline-state", "done", { timeout: 90_000 });
  await expect(hejmar.getByText("Çevrimdışı hazır")).toBeAttached();

  await scriptsKept(page);
  await context.setOffline(true);
  await page.goto("/tr/learn/ku-kurmanji/hejmar");
  await page.waitForSelector("html[data-hydrated]");
  await expect(page.getByRole("heading", { level: 1, name: "Hejmar 1–5" })).toBeVisible();
  await expect(page.getByText(/Çevrimdışısın/)).toBeVisible();
  // The first card of "Hejmar" asks for "yek" (one apple).
  await page.getByRole("button", { name: "🍎", exact: true }).click();
  await expect(page.getByText("Aferin!")).toBeVisible();
  await context.setOffline(false);
});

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
  // The result is written to IndexedDB as the lesson ends; leaving before it is there would lose it.
  await expect(page.locator("[data-completed][data-saved]")).toBeVisible();
}

test("finishing a module unlocks a level certificate that verifies on the /verify page", async ({ page, request }) => {
  await playLesson(page, request, "ku-kurmanji", "reng");
  await playLesson(page, request, "ku-kurmanji", "hejmar");

  await open(page, "/tr/learn/ku-kurmanji");
  await page.getByRole("link", { name: /seviye belgesi hazır/ }).click();
  await page.waitForURL(/\/tr\/diploma\?/);
  await expect(page.getByText("2 dersten 2 tamamlandı")).toBeVisible();
  await page.getByLabel("Öğrenenin adı").fill("Rojîn Demir");
  await page.getByRole("button", { name: /Seviye belgesini oluştur/ }).click();
  await expect(page.getByText("Rojîn Demir")).toBeVisible({ timeout: 15_000 });
  await expect(page.getByAltText("Doğrulamak için QR kodu tara.")).toBeVisible();
  await expect(page.getByText(/Yerel belge/)).toBeVisible(); // no ISSUER_PRIVATE_KEY in CI → unsigned

  await page.getByRole("link", { name: "Seviye belgesi doğrula" }).click();
  // The verify page follows the browser language; the test browser is English.
  await expect(page.getByText(/Contents verified|İçerik doğrulandı/)).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText("Rojîn Demir")).toBeVisible();
});

test("Kurmanji switches between Latin and Arabic script without losing the score", async ({ page }) => {
  await open(page, "/tr/learn/ku-kurmanji/reng");
  await expect(page.getByText("sor", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "🔴", exact: true }).click();
  // The one script control lives in the menu: a select with the two scripts, not a switch on the lesson page.
  await expect(page.getByRole("button", { name: "ئەبج" })).toHaveCount(0);
  await page.locator("[data-shell-menu]").click();
  await page.getByLabel("Alfabe").selectOption("alt");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("heading", { level: 1, name: "ڕەنگ" })).toBeVisible();
  await expect(page.getByText("سۆر", { exact: true })).toBeVisible();
  await expect(page.getByText("٢", { exact: true })).toBeVisible(); // score shown with Arabic-Indic digits
  await page.locator("[data-shell-menu]").click();
  await page.getByLabel("Alfabe").selectOption("primary");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("heading", { level: 1, name: "Reng" })).toBeVisible();
});

test("Persian lessons use Persian digits and a right-to-left layout", async ({ page }) => {
  await open(page, "/fa/learn/fa/adad");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.getByRole("heading", { level: 1, name: "عددها ۱–۵" })).toBeVisible();
});

test("creative activities: memory pairs, sorting baskets and a song can be finished", async ({ page, request }) => {
  // Memory: open both halves of every pair.
  const memory = (await (await request.get("/content/lessons/ku-kurmanji/biranina-heywanan.json")).json()) as { items: { id: string }[] };
  await open(page, "/tr/learn/ku-kurmanji/biranina-heywanan");
  await expect(page.getByText("İki kart çevir. Eşleri bul!")).toBeVisible();
  for (const card of memory.items) {
    await page.locator(`[data-tile="${card.id}:p"]`).click();
    await page.locator(`[data-tile="${card.id}:m"]`).click();
  }
  await expect(page.getByText("Ders bitti!")).toBeVisible();
  await expect(page.getByLabel("3/3")).toBeVisible();

  // Sort: one wrong basket first, then everything right.
  const sort = (await (await request.get("/content/lessons/ku-kurmanji/feki-an-heywan.json")).json()) as {
    groups: { id: string; label: string }[];
    items: { prompt: { text: string }; group: string }[];
  };
  await open(page, "/tr/learn/ku-kurmanji/feki-an-heywan");
  const basket = (id: string) => page.getByRole("button", { name: new RegExp(sort.groups.find((g) => g.id === id)!.label) });
  const first = sort.items[0];
  await page.getByRole("button", { name: first.prompt.text, exact: true }).click();
  await basket(sort.groups.find((g) => g.id !== first.group)!.id).click();
  for (const item of sort.items) {
    await page.getByRole("button", { name: item.prompt.text, exact: true }).click();
    await basket(item.group).click();
  }
  await expect(page.getByText("Ders bitti!")).toBeVisible();
  await expect(page.getByLabel("2/3")).toBeVisible();

  // Song: tap every line (speech/tone fallback when no recording exists).
  const song = (await (await request.get("/content/lessons/ku-kurmanji/strana-rengan.json")).json()) as { items: { prompt: { text: string } }[] };
  await open(page, "/tr/learn/ku-kurmanji/strana-rengan");
  for (const line of song.items) await page.getByRole("button", { name: line.prompt.text }).click();
  await expect(page.getByText("Ders bitti!")).toBeVisible({ timeout: 20_000 });

  // The one lesson list shows the creative lessons with the others, under their subjects.
  await open(page, "/tr/learn/ku-kurmanji");
  await expect(page.locator("section[data-subject=music] li[data-lesson-id=strana-rengan]")).toBeVisible();
  await expect(page.locator("li[data-lesson-id=biranina-heywanan]")).toBeVisible();
});

test("anyone can check a pen-name authorship claim offline", async ({ page }) => {
  await open(page, "/tr/teacher/verify");
  await page.getByLabel(/Öğreten kimliği/).fill("t-ppuniqmkm4");
  await page.getByLabel(/Gizli anahtar/).fill("ABCD EFGH IJKL MNOP QRST UVWX");
  await page.getByRole("button", { name: "Doğrula" }).click();
  await expect(page.getByText(/Anahtar eşleşiyor/)).toBeVisible();
  await page.getByLabel(/Gizli anahtar/).fill("abcd-efgh-ijkl-mnop-qrst-uvwy");
  await page.getByRole("button", { name: "Doğrula" }).click();
  await expect(page.getByText(/eşleşmiyor/)).toBeVisible();
});

test("motion can be switched off in settings", async ({ page }) => {
  await open(page, "/tr/settings");
  const motion = page.getByRole("checkbox", { name: /Hareketi azalt/ });
  await expect(motion).toBeEnabled();
  await motion.click();
  await expect(motion).toBeChecked();
  await expect(page.locator("html")).toHaveAttribute("data-motion", "reduced");
  await open(page, "/tr");
  await expect(page.locator("html")).toHaveAttribute("data-motion", "reduced");
});

test("the Kurmanji teacher workshop is fully Kurdish and nothing hides under the bars", async ({ page }) => {
  await open(page, "/ku-kurmanji/studio");
  await expect(page.getByRole("heading", { level: 1, name: /Kargeha Mamosteyan/ })).toBeVisible();
  for (const label of ["Vebêje", "Tevn", "Deng bide", "Biweşîne", "Zimanê naverokê", "Ast", "Cureyê dersê", "Qada dersê"]) {
    await expect(page.getByText(label, { exact: true }).first()).toBeVisible();
  }
  await expect(page.getByRole("button", { name: "Bişîne", exact: true })).toBeVisible();
  const body = await page.locator("main").innerText();
  for (const turkish of ["Gönder", "Öğreten", "Ders türü", "Seviye", "Kaydet", "Canlı önizleme"]) expect(body).not.toContain(turkish);

  // After scrolling to the very end, the last content sits above the bottom bar of gates.
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  const nav = page.locator("[data-shell-nav=bottom]");
  if (await nav.isVisible()) {
    const navTop = (await nav.boundingBox())!.y;
    const lastBottom = await page.evaluate(() => {
      const main = document.querySelector("main")!;
      const items = main.querySelectorAll("section, figure, form, fieldset");
      return Math.max(...Array.from(items).map((el) => el.getBoundingClientRect().bottom));
    });
    expect(lastBottom).toBeLessThanOrEqual(navTop);
  }
});

test("content direction follows the content language, even inside a Kurmanji interface", async ({ page }) => {
  await open(page, "/ku-kurmanji/learn/ku-sorani/req-shil-gaz");
  await expect(page.locator("[data-content-dir='rtl']").first()).toBeVisible();
  await open(page, "/ku-kurmanji/learn/ku-kurmanji/reng");
  await expect(page.locator("[data-content-dir='ltr']").first()).toBeVisible();
  await open(page, "/ku-kurmanji/studio");
  await page.getByLabel("Zimanê naverokê").selectOption("ku-sorani");
  await expect(page.getByPlaceholder(/Dersa xwe vebêje/)).toHaveAttribute("dir", "rtl");
});

test("the workshop builds a lesson from the offline lexicon and survives without a network", async ({ page, context }) => {
  await open(page, "/ku-kurmanji/studio");
  // "Colours" is the default topic.
  await expect(page.getByRole("button", { name: /Reng/, pressed: true }).first()).toBeVisible();
  await page.getByRole("button", { name: "Dersê ava bike" }).click();
  await expect(page.getByText(/Ders ji ferhengê hat avakirin/)).toBeVisible();
  await expect(page.locator("figure").first()).toContainText("rêz hatin ristin");

  // Offline: the server cannot be reached, so the browser parses the text itself and adds lexicon pictures.
  await scriptsKept(page);
  await context.setOffline(true);
  await page.getByRole("button", { name: /Stran/ }).click();
  await page.getByPlaceholder(/Dersa xwe vebêje/).fill("Rengên min\nsor\nkesk\nşîn");
  await page.getByRole("button", { name: "Bişîne", exact: true }).click();
  await expect(page.getByText(/bêînternet hat avakirin/)).toBeVisible();
  await expect(page.locator("[data-mark=\"done\"]", { hasText: /^Rengên min — / })).toBeVisible();
  await context.setOffline(false);
});

test("a configured local endpoint that is down falls back without breaking the workshop", async ({ page }) => {
  await open(page, "/ku-kurmanji/settings");
  const teacher = page.getByRole("checkbox", { name: /Moda mamoste/ });
  await expect(teacher).toBeEnabled();
  await teacher.click();
  const mine = page.getByRole("radio", { name: /Komputera min/ });
  await mine.click();
  await expect(mine).toBeChecked();
  await page.getByLabel("Navê modelê").fill("qwen2.5:3b");
  await page.getByLabel("Navnîşana xala dawî").fill("http://127.0.0.1:9/v1");
  await open(page, "/ku-kurmanji/studio");
  await expect(page.getByText(/Motor: zekaya te ya xwe · qwen2.5:3b/)).toBeVisible();
  await page.getByPlaceholder(/Dersa xwe vebêje/).fill("Reng\nsor = 🔴\nkesk = 🟢\nşîn = 🔵");
  await page.getByRole("button", { name: "Bişîne", exact: true }).click();
  await expect(page.getByText(/Zekaya te ya herêmî bersiv neda/)).toBeVisible({ timeout: 20_000 });
  await expect(page.locator("[data-mark=\"done\"]", { hasText: /^Reng — / })).toBeVisible();
});

test("the teachers' workshop opens with no network once it has been visited", async ({ page, context }) => {
  await open(page, "/ku-kurmanji/studio");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect
    .poll(async () => page.evaluate(async () => !!(await caches.match("/ku-kurmanji/studio"))), { timeout: 15_000 })
    .toBe(true);
  await scriptsKept(page);
  await context.setOffline(true);
  await page.goto("/ku-kurmanji/studio");
  await page.waitForSelector("html[data-hydrated]");
  await expect(page.getByRole("heading", { level: 1, name: /Kargeha Mamosteyan/ })).toBeVisible();
  // …and still builds a lesson, from the offline lexicon.
  await page.getByRole("button", { name: "Dersê ava bike" }).click();
  await expect(page.getByText(/Ders ji ferhengê hat avakirin/)).toBeVisible();
  await context.setOffline(false);
});

test("science and AI pack: lessons grouped by subject, sort like a machine, and build an AI lesson offline", async ({ page, request }) => {
  // The one lesson list is grouped by subject.
  await open(page, "/tr/learn/ku-kurmanji");
  await expect(page.locator("section[data-subject=ai] h2")).toHaveText("Yapay Zekâ");
  await expect(page.locator("section[data-subject=ai]")).toContainText("Wek makîneyê polîn bike");
  await expect(page.locator("section[data-subject=ai]")).not.toContainText("Ronahî dide an na?");
  await expect(page.locator("section[data-subject=physics]")).toContainText("Ronahî dide an na?");

  // Sort living things and machines into their baskets.
  const lesson = (await (await request.get("/content/lessons/ku-kurmanji/zindi-an-makine.json")).json()) as {
    groups: { id: string; label: string }[];
    items: { prompt: { text: string }; group: string }[];
  };
  await open(page, "/tr/learn/ku-kurmanji/zindi-an-makine");
  for (const item of lesson.items) {
    await page.getByRole("button", { name: item.prompt.text, exact: true }).click();
    await page.getByRole("button", { name: new RegExp(lesson.groups.find((g) => g.id === item.group)!.label) }).click();
  }
  await expect(page.getByText("Ders bitti!")).toBeVisible();
  await expect(page.getByLabel("3/3")).toBeVisible();

  // The workshop builds an AI lesson from the lexicon with no network, and says which terms are drafts.
  await open(page, "/ku-kurmanji/studio");
  await scriptsKept(page);
  await page.context().setOffline(true);
  const lexiconPanel = page.locator("details").filter({ hasText: "Dersê ava bike" });
  await lexiconPanel.getByRole("button", { name: /Zekaya çêkirî/ }).click();
  await expect(page.getByText(/peyvên zanistî hîn pêşnûme ne/)).toBeVisible();
  await page.getByRole("button", { name: "Dersê ava bike" }).click();
  await expect(page.getByText(/Ders ji ferhengê hat avakirin/)).toBeVisible();
  await page.context().setOffline(false);
});

test("living library: pages turn in reading direction and every word opens the offline dictionary", async ({ page, context }) => {
  // A Kurmanji tale reads left to right; a tapped word shows its picture and the other varieties.
  await open(page, "/ku-kurmanji/library");
  await page.getByRole("link", { name: /Pisîka biçûk û stêrk/ }).click();
  await page.waitForURL(/pisika-bicuk-u-sterk/);
  await page.waitForSelector("html[data-hydrated]");
  const book = page.locator("section[aria-roledescription=page]");
  await expect(book).toHaveAttribute("dir", "ltr");
  await page.keyboard.press("ArrowRight");
  await expect(page.getByText("2 / 6")).toBeVisible();
  await book.locator('button[data-word="Heyv"]').click();
  const card = page.getByRole("dialog", { name: "Ferheng" });
  await expect(card).toBeVisible();
  await expect(card).toContainText("مانگ");
  await card.getByRole("button", { name: "Bigire" }).click();
  await expect(card).toBeHidden();

  // A Sorani comic reads right to left, is saved, and still works with no network.
  await open(page, "/tr/library/ku-sorani/robot-u-tow");
  await expect(book).toHaveAttribute("dir", "rtl");
  await page.getByRole("button", { name: /Çevrimdışı kaydet/ }).click();
  await expect(page.getByText(/Çevrimdışı hazır/)).toBeVisible();
  await scriptsKept(page);
  await context.setOffline(true);
  await page.reload();
  await page.waitForSelector("html[data-hydrated]");
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByText("2 / 4")).toBeVisible();
  await page.getByRole("button", { name: "Sonraki sayfa" }).click();
  await expect(page.getByText("3 / 4")).toBeVisible();
  await page.getByRole("button", { name: "Önceki sayfa" }).click();
  await book.locator('button[data-word="تۆوەکە"]').first().click();
  const sozluk = page.getByRole("dialog", { name: "Sözlük" });
  await expect(sozluk).toContainText("tohum");
  await expect(sozluk).toContainText("tov");
  await page.keyboard.press("Escape");
  await book.locator('button[data-word="کرا"]').click();
  await expect(sozluk).toContainText("henüz sözlükte yok");
  await context.setOffline(false);
});

test("Agirê TV: narration and subtitle choice, download to device, offline playback", async ({ page, context }, testInfo) => {
  await open(page, "/tr/tv");
  await page.getByRole("link", { name: /Kilimin resimleri/ }).click();
  await page.waitForURL(/\/tv\/rengen-kilime/);
  await page.waitForSelector("html[data-hydrated]");
  const video = page.locator("video");
  const audio = page.locator("audio");
  await expect(video).toBeVisible();

  // Narration starts in a Kurdish variety; the missing recording is said out loud, not hidden.
  const narration = page.getByRole("group", { name: "Ses dili" });
  await expect(narration.getByRole("button", { name: "Kurmancî" })).toHaveAttribute("aria-pressed", "true");
  await expect(audio).toHaveAttribute("src", /audio-ku-kurmanji/);
  await expect(page.getByText(/örnek müzik/)).toBeVisible();
  await narration.getByRole("button", { name: "سۆرانی" }).click();
  await expect(audio).toHaveAttribute("src", /audio-ku-sorani/);

  // Subtitles: exactly the chosen track is shown.
  await page.getByRole("group", { name: "Altyazı" }).getByRole("button", { name: "Zazakî" }).click();
  await expect
    .poll(() => video.evaluate((v: HTMLVideoElement) => Array.from(v.textTracks).filter((t) => t.mode === "showing").map((t) => t.language)))
    .toEqual(["ku-zazaki"]);

  // No third-party requests: every media file comes from this deployment.
  const foreign: string[] = [];
  page.on("request", (r) => {
    if (!/^(blob:)?http:\/\/localhost[:/]/.test(r.url())) foreign.push(r.url());
  });

  // Download, go offline, reload: the video plays from the device.
  await page.getByRole("button", { name: /Cihaza indir/ }).click();
  await expect(page.getByText(/Cihazda \(/)).toBeVisible({ timeout: 20_000 });
  await scriptsKept(page);
  await context.setOffline(true);
  await page.reload();
  await page.waitForSelector("html[data-hydrated]");
  await expect(page.getByText(/Cihazda \(/)).toBeVisible();
  await expect(video).toHaveAttribute("src", /^blob:/);
  await expect(audio).toHaveAttribute("src", /^blob:/);
  if (testInfo.project.name === "chromium-android") {
    await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.readyState)).toBeGreaterThanOrEqual(1);
    await video.evaluate((v: HTMLVideoElement) => v.play());
    await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime), { timeout: 10_000 }).toBeGreaterThan(0.3);
  }

  // Removing the download while offline leaves an honest message instead of a broken player.
  await page.getByRole("button", { name: "Cihazdan kaldır" }).click();
  await expect(page.getByText(/Bu video cihazda değil/)).toBeVisible();
  await context.setOffline(false);
  expect(foreign).toEqual([]);
});

test("teachers record narration for book pages and video tracks", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium-android", "needs Chromium's fake microphone");
  await open(page, "/ku-kurmanji/settings");
  const teacher = page.getByRole("checkbox", { name: /Moda mamoste/ });
  await teacher.click();
  await expect(teacher).toBeChecked();

  // A book page in the teacher's own voice; children on this device can then listen to it.
  await open(page, "/tr/library/ku-kurmanji/pisika-bicuk-u-sterk");
  const pageVoice = page.getByRole("region", { name: "Bu sayfayı kendi sesinle oku" });
  await pageVoice.getByRole("button", { name: /Kaydet/ }).click();
  await expect(pageVoice.getByText(/Kaydediliyor/)).toBeVisible();
  await page.waitForTimeout(1200);
  await pageVoice.getByRole("button", { name: /Durdur/ }).click();
  await expect(pageVoice.getByText("Bu cihaza kaydedildi")).toBeVisible();
  await expect(page.getByRole("button", { name: /Sayfayı dinle/ })).toBeVisible();
  // The next page has no recording yet.
  await page.getByRole("button", { name: "Sonraki sayfa" }).click();
  await expect(page.getByRole("button", { name: /Sayfayı dinle/ })).toBeHidden();

  // A video's Sorani track recorded over the silent picture replaces the placeholder here.
  await open(page, "/tr/tv/rengen-kilime");
  await page.getByRole("group", { name: "Ses dili" }).getByRole("button", { name: "سۆرانی" }).click();
  const trackVoice = page.getByRole("region", { name: "Anlatımı kendi sesinle kaydet" });
  await trackVoice.getByRole("button", { name: /Kaydet/ }).click();
  await expect.poll(() => page.locator("video").evaluate((v: HTMLVideoElement) => !v.paused)).toBe(true);
  await page.waitForTimeout(1200);
  await trackVoice.getByRole("button", { name: /Durdur/ }).click();
  await expect(page.getByText(/Bu cihazda kaydedilmiş sesi dinliyorsun/)).toBeVisible();
  await expect(page.locator("audio")).toHaveAttribute("src", /^blob:/);
});

test("media studio: place a character, give it movements and a voice, download the film", async ({ page }, testInfo) => {
  await open(page, "/tr/media-studio");
  await page.getByLabel("Filmin adı").fill("Belek dimeşe");
  await page.getByLabel("Süre (saniye)").fill("3");
  await page.getByRole("button", { name: "Karakter ekle 🐱" }).click();
  const character = page.getByRole("region", { name: "Karakter" });
  await expect(character).toBeVisible();
  await character.getByRole("button", { name: /Yürü/ }).click();
  await expect(character.getByText(/6 hareket noktası/)).toBeVisible();
  await page.getByRole("button", { name: "Gece" }).click();
  await expect(page.getByRole("button", { name: "Gece" })).toHaveAttribute("aria-pressed", "true");

  // The project survives a reload (saved in the browser).
  await page.reload();
  await page.waitForSelector("html[data-hydrated]");
  await expect(page.getByLabel("Filmin adı")).toHaveValue("Belek dimeşe");

  if (testInfo.project.name !== "chromium-android") return;
  // Select the cat on the stage, record its voice with a caption, then export the film.
  const stage = page.getByRole("img", { name: "Sahne" });
  const box = (await stage.boundingBox())!;
  await page.getByLabel("Zaman çizelgesi").fill("0");
  await stage.click({ position: { x: box.width * 0.5, y: box.height * 0.62 } });
  await page.getByLabel("Konuşma yazısı (isteğe bağlı)").fill("Silav!");
  await character.getByRole("button", { name: /Kaydet/ }).click();
  await page.waitForTimeout(1200);
  await character.getByRole("button", { name: /Durdur/ }).click();
  await expect(page.getByRole("region", { name: "Sesler" }).getByText("Silav!")).toBeVisible();

  const downloadPromise = page.waitForEvent("download", { timeout: 45_000 });
  await page.getByRole("button", { name: /Filmi indir/ }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("belek-dimese.webm");
  const file = await download.path();
  const { readFile } = await import("node:fs/promises");
  const bytes = await readFile(file);
  expect(bytes.length).toBeGreaterThan(2000);
  expect(bytes.subarray(0, 4).toString("hex")).toBe("1a45dfa3");
  await expect(page.getByText(/Film hazır/)).toBeVisible();
});

test("science lab: gravity, collisions and the seesaw behave like real physics", async ({ page }) => {
  await open(page, "/tr/lab");
  const readings = page.getByRole("list", { name: "Ölçümler" });
  const seconds = async (name: string) => Number((((await readings.getByText(new RegExp(`^${name}:`)).textContent()) ?? "").match(/([\d.,]+) sn/)?.[1] ?? "NaN").replace(",", "."));

  // In a vacuum the stone and the ball land together.
  await page.getByRole("button", { name: /Bırak/ }).click();
  await expect(readings.getByText(/^Top: [\d.,]+ sn/)).toBeVisible({ timeout: 10_000 });
  await expect(readings.getByText(/^Taş: [\d.,]+ sn/)).toBeVisible();
  expect(Math.abs((await seconds("Taş")) - (await seconds("Top")))).toBeLessThan(0.05);
  await expect(page.getByText(/Hava yokken her şey aynı hızla düşer/)).toBeVisible();

  // With air, the feather is much slower.
  await page.getByRole("checkbox", { name: "Hava" }).check();
  await page.getByRole("button", { name: /Bırak/ }).click();
  await expect(readings.getByText(/^Tüy: [\d.,]+ sn/)).toBeVisible({ timeout: 10_000 });
  expect(await seconds("Tüy")).toBeGreaterThan((await seconds("Taş")) + 0.5);

  // A light cart hitting a heavy one bounces back.
  await page.getByRole("tab", { name: "Çarpışma" }).click();
  await page.getByRole("button", { name: "Ağır" }).click();
  await page.getByRole("button", { name: /İt!/ }).click();
  await expect(page.getByText("Hız: sol -3 · sağ 3")).toBeVisible({ timeout: 10_000 });

  // 2 kg at place 1 balances 1 kg at place 2; one more kilo on the right tips it.
  await page.getByRole("tab", { name: "Denge" }).click();
  await page.getByRole("button", { name: "2 kg" }).click();
  await page.getByRole("button", { name: "Sol 1" }).click();
  await page.getByRole("button", { name: "1 kg" }).click();
  await page.getByRole("button", { name: "Sağ 2" }).click();
  await page.waitForTimeout(2500);
  await expect(page.getByText("Dengede! ⚖️")).toBeVisible();
  await page.getByRole("button", { name: "Sağ 1" }).click();
  await expect(page.getByText("Sağ taraf indi.")).toBeVisible({ timeout: 10_000 });
});

test("game studio: play a template, write a new rule with blocks, export the game", async ({ page }) => {
  await open(page, "/tr/game-maker");
  await expect(page.getByLabel("Oyunun adı")).toHaveValue("Elmaları topla");

  // Play the template: arrow rules move the cat, apples score, the last apple wins.
  await page.getByRole("tab", { name: /Oyna/ }).click();
  const press = async (keys: string[]) => {
    for (const k of keys) await page.getByRole("button", { name: k, exact: true }).click();
  };
  await press(["Sağ", "Sağ", "Aşağı"]);
  await expect(page.getByText("elma!")).toBeVisible();
  await press(["Sağ", "Sağ", "Sağ", "Aşağı", "Aşağı", "Sol", "Aşağı", "Sağ", "Sağ", "Sol", "Sol", "Sol", "Sol", "Sol"]);
  await expect(page.getByText(/Kazandın!/)).toBeVisible();

  // Edit: a new rule "WHEN the game starts, IF always, DO say 'Silav'".
  await page.getByRole("tab", { name: /Düzenle/ }).click();
  await page.getByRole("button", { name: /Yeni kural/ }).click();
  await page.getByLabel("OLDUĞUNDA (8)").selectOption({ label: "oyun başlarsa" });
  await page.getByLabel("YAP (8) 1").selectOption({ label: "söyle" });
  await page.getByRole("listitem", { name: "8. kural" }).getByLabel("Yazı").fill("Silav");
  await page.getByRole("tab", { name: /Oyna/ }).click();
  await expect(page.getByText("Silav", { exact: true })).toBeVisible();

  // The game is saved in the browser and can be shared as a file.
  await page.reload();
  await page.waitForSelector("html[data-hydrated]");
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: /Oyunu indir/ }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("elmalari-topla.json");
  const { readFile } = await import("node:fs/promises");
  const game = JSON.parse(await readFile(await download.path(), "utf8"));
  expect(game.rules).toHaveLength(8);
  expect(game.rules[7].when).toEqual({ type: "start" });
});


test("AI education: levels, unit lessons in the chosen dialect, the robot game and the teacher guide", async ({ page }) => {
  // Opening a language's lessons remembers it as the learned language; the AI programme follows it.
  await open(page, "/tr/learn/ku-kurmanji");
  // The choice is written to IndexedDB after the page has settled; a slower engine (WebKit) must
  // finish writing it before the next page reads it.
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          new Promise<string | undefined>((resolve) => {
            const req = indexedDB.open("keyval-store");
            req.onsuccess = () => {
              try {
                const get = req.result.transaction("keyval").objectStore("keyval").get("settings");
                get.onsuccess = () => resolve((get.result as { learnLanguage?: string } | undefined)?.learnLanguage);
                get.onerror = () => resolve(undefined);
              } catch {
                resolve(undefined);
              }
            };
            req.onerror = () => resolve(undefined);
          }),
      ),
    )
    .toBe("ku-kurmanji");
  await open(page, "/tr/gate/learn");
  await page.getByRole("link", { name: /Yapay zekâ öğrenimi/ }).click();
  await expect(page).toHaveURL(/\/tr\/ai$/);
  await page.waitForSelector("html[data-hydrated]");
  for (const name of ["Makineler ve örüntüler", "Algoritmalar ve veri", "Yapay zekâ ve toplum"]) await expect(page.getByRole("heading", { name })).toBeVisible();

  // Lessons follow the chosen dialect.
  const unit = page.locator("[data-unit=nimune-nas-bike]");
  await expect(unit.getByRole("link", { name: "Wek makîneyê rengan kom bike" })).toHaveAttribute("href", "/tr/learn/ku-kurmanji/rengan-kom-bike");
  await page.getByLabel("Ders dili").selectOption("ku-sorani");
  await expect(unit.getByRole("link", { name: "وەک ئامێرێک ڕەنگەکان کۆبکەوە" })).toHaveAttribute("href", "/tr/learn/ku-sorani/rengekan-kombikewe");

  // The teacher guide opens.
  await page.getByText("Bir ders", { exact: true }).click();
  await expect(page.getByText(/Ekransız ısınma/)).toBeVisible();

  // The robot unit opens its template in the game studio.
  await page.locator("[data-unit=robot-ferman]").getByRole("link", { name: "Aç" }).click();
  await expect(page).toHaveURL(/game-maker\?template=robot-to-apple/);
  await expect(page.getByLabel("Oyunun adı")).toHaveValue("Robot ve elma");
});
