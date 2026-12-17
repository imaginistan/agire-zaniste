/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { describe, expect, it } from "vitest";
import { generateWithFallback } from "@/lib/llm/fallback-chain";
import { contextTurns, interpretModelOutput } from "@/lib/llm/lesson-from-model";
import { LESSON_GENERATOR_PROMPT } from "@/lib/llm/prompts/lesson-generator";
import { parseStructuredLesson } from "@/lib/llm/structured-parser";
import type { GenerateLessonInput } from "@/lib/llm/types";

const input: GenerateLessonInput = {
  messages: [{ role: "user", content: "Rengan: sor = kırmızı, kesk = yeşil, şîn = mavi" }],
  language: "ku-kurmanji",
  level: 1,
  type: "vocabulary",
  subject: "language",
  today: "2026-11-13",
  uiLocale: "tr",
};

const card = (id: string, word: string, emoji: string) => ({
  id,
  prompt: { text: word, audioUrl: null },
  options: [
    { id: "o1", emoji, audioUrl: null },
    { id: "o2", emoji: "⚪", audioUrl: null },
  ],
  correctOptionId: "o1",
  hint: `${emoji} ${word}`,
});

const reply = (translations: unknown) =>
  JSON.stringify({
    id: "reng",
    title: "Reng",
    description: "Reng",
    contributor: { name: "T" },
    version: 1,
    createdAt: "2026-11-13",
    rewards: { starsPerCorrect: 2, bonusForPerfect: 3 },
    items: [card("c1", "sor", "🔴"), card("c2", "kesk", "🟢"), card("c3", "şîn", "🔵")],
    translations,
  });

describe("the teacher studio asks for helper text in the teacher's interface language", () => {
  it("tells the model both languages and the translations rule", () => {
    const context = contextTurns(input)[0].content;
    expect(context).toContain("Target language code: ku-kurmanji");
    expect(context).toContain("Teacher's interface language code: tr");
    expect(context).toContain('"translations" under "tr"');
    expect(LESSON_GENERATOR_PROMPT).toMatch(/Taught text .* is ALWAYS in the target language/);
    expect(LESSON_GENERATOR_PROMPT).toContain("translations?:");
    // Same language for both: nothing to translate.
    expect(contextTurns({ ...input, uiLocale: "ku-kurmanji" })[0].content).toContain('no "translations" needed');
    expect(contextTurns({ ...input, uiLocale: undefined })[0].content).toContain("unknown");
  });

  it("keeps the interface-language layer, validated with Zod, and drops languages the teacher cannot check", () => {
    const result = interpretModelOutput(
      reply({ tr: { title: "Renkler", items: { c1: { prompt: "kırmızı", hint: "🔴 kırmızı" } } }, ar: { title: "الألوان" } }),
      input,
      "test",
    );
    expect(result.kind).toBe("lesson");
    if (result.kind !== "lesson") return;
    expect(result.lesson.translations).toEqual({ tr: { title: "Renkler", items: { c1: { prompt: "kırmızı", hint: "🔴 kırmızı" } } } });
    expect(result.lesson.title).toBe("Reng");
  });

  it("rejects a layer that points at cards that do not exist (the correction turn then asks again)", () => {
    const result = interpretModelOutput(reply({ tr: { items: { c9: { hint: "x" } } } }), input, "test");
    expect(result.kind).toBe("error");
    if (result.kind === "error") expect(result.errors?.join()).toMatch(/unknown card id "c9"/);
  });

  it("sends the interface locale to the server in a field older servers ignore", async () => {
    let body: Record<string, unknown> = {};
    const fetchImpl = (async (_url: string, init: RequestInit) => {
      body = JSON.parse(String(init.body));
      return new Response(JSON.stringify({ kind: "question", question: "?", provider: "server" }), { status: 200 });
    }) as unknown as typeof fetch;
    await generateWithFallback(input, "", { fetchImpl });
    expect(body.uiLocale).toBe("tr");
    expect(body.language).toBe("ku-kurmanji");
  });

  it("offline structured input puts the meaning column into the teacher's interface language", async () => {
    const r = parseStructuredLesson({ text: "Reng\nsor = kırmızı = 🔴\nkesk = yeşil = 🟢\nşîn = mavi = 🔵", language: "ku-kurmanji", level: 1, type: "vocabulary", today: "2026-11-13", uiLocale: "tr" });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.lesson.items[0].hint).toBe("🔴 sor");
    expect(r.lesson.translations?.tr?.items?.c1).toEqual({ prompt: "kırmızı", hint: "🔴 kırmızı" });
    // The offline path of the chain passes the locale too.
    const failing = (async () => {
      throw new Error("offline");
    }) as unknown as typeof fetch;
    const { result } = await generateWithFallback({ ...input, type: "vocabulary" }, "Reng\nsor = kırmızı = 🔴\nkesk = yeşil = 🟢\nşîn = mavi = 🔵", { fetchImpl: failing });
    expect(result.kind === "lesson" && result.lesson.translations?.tr?.items?.c2?.prompt).toBe("yeşil");
    // Without an interface locale the old behaviour stays.
    const old = parseStructuredLesson({ text: "Reng\nsor = kırmızı = 🔴\nkesk = yeşil = 🟢\nşîn = mavi = 🔵", language: "ku-kurmanji", level: 1, type: "vocabulary", today: "2026-11-13" });
    expect(old.ok && old.lesson.items[0].hint).toBe("🔴 kırmızı");
  });
});
