/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { describe, expect, it } from "vitest";
import { generateLessonLocally, listEndpointModels } from "@/lib/llm/local-ai";

const input = {
  messages: [{ role: "user" as const, content: "Reng: sor, kesk, şîn" }],
  language: "ku-kurmanji",
  level: 1 as const,
  type: "song" as const,
  subject: "music" as const,
  today: "2026-11-01",
};

const lesson = {
  id: "reng",
  title: "Reng",
  description: "Reng",
  contributor: { name: "Teacher" },
  version: 1,
  createdAt: "2026-11-01",
  rewards: { starsPerCorrect: 2, bonusForPerfect: 3 },
  items: ["Sêv sor e", "Dar kesk e", "Ezman şîn e"].map((text, i) => ({ id: `l${i + 1}`, prompt: { text, audioUrl: null } })),
};

function endpoint(replies: string[]) {
  const calls: { url: string; body: { model: string; messages: { role: string }[] } }[] = [];
  const f = (async (url: string, init?: RequestInit) => {
    if (url.endsWith("/models")) return new Response(JSON.stringify({ data: [{ id: "qwen2.5:3b" }, { id: "llama3.2" }] }));
    calls.push({ url, body: JSON.parse(String(init?.body)) });
    const content = replies.shift() ?? "";
    return new Response(JSON.stringify({ choices: [{ message: { content } }] }));
  }) as unknown as typeof fetch;
  return { f, calls };
}

describe("local AI", () => {
  it("is skipped when off", async () => {
    expect(await generateLessonLocally({ mode: "off" }, input)).toBeNull();
  });
  it("builds a validated lesson through an OpenAI-compatible endpoint, forcing our own fields", async () => {
    const { f, calls } = endpoint(["```json\n" + JSON.stringify({ ...lesson, license: "proprietary", needsReview: false }) + "\n```"]);
    const r = await generateLessonLocally({ mode: "endpoint", endpoint: "http://localhost:11434/v1/", model: "qwen2.5:3b" }, input, { fetchImpl: f });
    expect(r?.kind).toBe("lesson");
    if (r?.kind !== "lesson") return;
    expect(r.lesson.license).toBe("CC-BY-SA-4.0");
    expect(r.lesson.needsReview).toBe(true);
    expect(r.lesson.type).toBe("song");
    expect(calls[0].url).toBe("http://localhost:11434/v1/chat/completions");
    expect(calls[0].body.messages[0].role).toBe("system");
  });
  it("asks once more with the validation errors, then reports failure for the studio to fall back", async () => {
    const { f, calls } = endpoint(["not json", JSON.stringify(lesson)]);
    const ok = await generateLessonLocally({ mode: "endpoint", endpoint: "http://x/v1", model: "m" }, input, { fetchImpl: f });
    expect(ok?.kind).toBe("lesson");
    expect(calls).toHaveLength(2);
    const bad = endpoint(["nope", "still nope"]);
    const failed = await generateLessonLocally({ mode: "endpoint", endpoint: "http://x/v1", model: "m" }, input, { fetchImpl: bad.f });
    expect(failed?.kind).toBe("error");
    const down = (async () => {
      throw new TypeError("Failed to fetch");
    }) as unknown as typeof fetch;
    expect((await generateLessonLocally({ mode: "endpoint", endpoint: "http://x/v1", model: "m" }, input, { fetchImpl: down }))?.kind).toBe("error");
  });
  it("lists endpoint models for the connection test", async () => {
    expect(await listEndpointModels("http://localhost:11434/v1", undefined, endpoint([]).f)).toEqual(["qwen2.5:3b", "llama3.2"]);
  });
});

describe("local network access", () => {
  it("marks requests to the teacher's own machine so Chrome can ask permission", async () => {
    const { addressSpaceFor } = await import("@/lib/llm/local-ai");
    expect(addressSpaceFor("http://localhost:11434/v1")).toBe("loopback");
    expect(addressSpaceFor("http://127.0.0.1:1234/v1")).toBe("loopback");
    expect(addressSpaceFor("http://192.168.1.20:11434/v1")).toBe("local");
    expect(addressSpaceFor("https://api.example.org/v1")).toBeUndefined();
    let seen: RequestInit | undefined;
    const f = (async (_u: string, init?: RequestInit) => {
      seen = init;
      return new Response(JSON.stringify({ data: [] }));
    }) as unknown as typeof fetch;
    await (await import("@/lib/llm/local-ai")).listEndpointModels("http://localhost:11434/v1", undefined, f);
    expect((seen as RequestInit & { targetAddressSpace?: string }).targetAddressSpace).toBe("loopback");
    expect(seen?.mode).toBe("cors");
  });
});
