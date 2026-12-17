/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Lesson } from "@/content/schema/lesson.schema";
import { generateWithFallback } from "@/lib/llm/fallback-chain";
import { MAX_QUESTION_CHARS, boundConversation, contextTurns, draftForPrompt, interpretModelOutput } from "@/lib/llm/lesson-from-model";
import type { GenerateLessonResult } from "@/lib/llm/types";

const input = {
  messages: [{ role: "user" as const, content: "Reng\nsor\nkesk\nşîn" }],
  language: "ku-kurmanji",
  level: 1 as const,
  type: "song" as const,
  subject: "music" as const,
  today: "2026-11-02",
};
const text = "Reng\nsor\nkesk\nşîn";
const serverAnswer: GenerateLessonResult = { kind: "question", question: "Ji bo kîjan temenî?", provider: "server" };
const serverOk = (async () => new Response(JSON.stringify(serverAnswer))) as unknown as typeof fetch;
const offline = (async () => {
  throw new TypeError("Failed to fetch");
}) as unknown as typeof fetch;

describe("workshop fallback chain", () => {
  it("uses the teacher's own AI first when it succeeds", async () => {
    const local: GenerateLessonResult = { kind: "question", question: "local?", provider: "local" };
    const r = await generateWithFallback(input, text, { local: { mode: "endpoint", endpoint: "x", model: "m" }, generateLocal: async () => local, fetchImpl: offline });
    expect(r.result).toBe(local);
    expect(r.notes).toEqual([]);
  });
  it("falls back to the server, with a note, when the own AI fails", async () => {
    const r = await generateWithFallback(input, text, {
      local: { mode: "endpoint", endpoint: "x", model: "m" },
      generateLocal: async () => ({ kind: "error", message: "refused", provider: "local" }),
      fetchImpl: serverOk,
    });
    expect(r.result).toEqual(serverAnswer);
    expect(r.notes).toEqual([{ key: "studio.ai.localFailed", reason: { code: "generic", vars: undefined } }]);
  });
  it("builds offline from text and lexicon when nothing can be reached", async () => {
    const r = await generateWithFallback(input, text, { local: { mode: "off" }, fetchImpl: offline });
    expect(r.notes).toEqual([{ key: "studio.ai.offlineFallback" }]);
    expect(r.result.kind).toBe("lesson");
    if (r.result.kind === "lesson") expect(r.result.lesson.items.map((c) => c.prompt.emoji)).toEqual(["🔴", "🟢", "🔵"]);
  });
  it("reports unreadable offline text instead of crashing", async () => {
    const r = await generateWithFallback({ ...input, type: "sort" }, "only a title", { fetchImpl: offline });
    expect(r.result.kind).toBe("error");
  });
  it("skips a server that does not serve this studio, and says so when it refuses", async () => {
    let called = false;
    const spy = (async () => {
      called = true;
      return new Response("{}");
    }) as unknown as typeof fetch;
    const skipped = await generateWithFallback(input, text, { fetchImpl: spy, serverOpen: false });
    expect(called).toBe(false);
    expect(skipped.result.kind).toBe("lesson");
    expect(skipped.notes).toEqual([]);
    const offlineSkip = await generateWithFallback(input, text, { fetchImpl: spy, serverOpen: false, online: false });
    expect(offlineSkip.notes).toEqual([{ key: "studio.ai.offlineFallback" }]);
    const refused = (async () => Response.json({ error: "studio-code-required" }, { status: 401 })) as unknown as typeof fetch;
    const r = await generateWithFallback(input, text, { fetchImpl: refused });
    expect(r.notes).toEqual([{ key: "studio.ai.serverClosed" }]);
    expect(r.result.kind).toBe("lesson");
  });
});

describe("what a model may see and say", () => {
  const reng = JSON.parse(readFileSync(join(process.cwd(), "content/lessons/ku-kurmanji/reng.json"), "utf8")) as Lesson;
  const voice = "data:audio/webm;base64,GkXfo0AgQoaBAUL3gQFC8oEEQvOBCEKCQAR3ZWJtQoeBAkKFgQIYU4BnQI0VSalmQCgq17FAAw9CQE2AQAZ3aGFtbXlXQUAGd2hhbW15RIlACECPQAAAAAAAFlSua0AxrkAu14EBY8WBAZyBACK1nEADdW5khkAFVl9WUDglhohAA1ZQOIOBAeBABrCBCLqBCB9DtnVAIueBAKNAHIEAAIAwAQCdASoIAAgAAUAmJaQAA3AA/vz0AAA=";
  const draft: Lesson = {
    ...reng,
    contributor: { name: "Mamoste", attribution: "name", teacherId: "t-abcdefghij", orcid: "0000-0002-1825-0097", githubHandle: "someone" },
    items: reng.items.map((c) => ({ ...c, prompt: { ...c.prompt, audioData: voice }, options: c.options?.map((o) => ({ ...o, audioData: voice })) })),
  };
  it("never carries recordings or personal identifiers", async () => {
    const clean = JSON.stringify(draftForPrompt(draft));
    expect(clean).not.toContain("audioData");
    expect(clean).not.toContain("t-abcdefghij");
    expect(clean).not.toContain("0000-0002-1825-0097");
    expect(clean).not.toContain("someone");
    expect(JSON.stringify(contextTurns({ ...input, currentLesson: draft }))).not.toContain("base64");

    let sent = "";
    const capture = (async (_url: string, init: RequestInit) => {
      sent = String(init.body);
      return new Response(JSON.stringify(serverAnswer));
    }) as unknown as typeof fetch;
    await generateWithFallback({ ...input, currentLesson: draft }, text, { fetchImpl: capture });
    expect(sent).not.toContain("audioData");
    expect(sent).not.toContain("t-abcdefghij");
  });
  it("bounds the conversation and the question passed back", () => {
    const long = Array.from({ length: 40 }, (_, i) => ({ role: (i % 2 ? "assistant" : "user") as "user" | "assistant", content: "x".repeat(8000) }));
    const bounded = boundConversation(long);
    expect(bounded.reduce((n, m) => n + m.content.length, 0)).toBeLessThanOrEqual(24_000);
    expect(bounded.at(-1)).toEqual(long.at(-1));
    const asked = interpretModelOutput(JSON.stringify({ question: "Here is your essay:\n" + "y".repeat(5000) }), { ...input }, "server");
    expect(asked.kind).toBe("question");
    if (asked.kind === "question") {
      expect(asked.question.length).toBeLessThanOrEqual(MAX_QUESTION_CHARS);
      expect(asked.question).not.toContain("\n");
    }
    const prose = interpretModelOutput("Sure! The capital of France is Paris.", { ...input }, "server");
    expect(JSON.stringify(prose)).not.toContain("Paris");
  });
});
