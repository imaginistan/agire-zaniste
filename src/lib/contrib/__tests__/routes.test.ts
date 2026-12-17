/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { lessonSchema } from "@/content/schema/lesson.schema";
import { refFor } from "@/engine/contrib/apply";
import { cardFromConcept } from "@/engine/contrib/build";
import { contributionPullRequest } from "@/lib/contrib/pull-request";

// GitHub is never reached from a test: the publisher is replaced and its calls recorded.
const published: { files: Record<string, string>; title: string; body: string }[] = [];
vi.mock("@/lib/contrib/publish", () => ({
  publishContributions: async (pr: { files: Record<string, string>; title: string; body: string }) => {
    published.push(pr);
    return { prUrl: "https://example.invalid/pr/1", prNumber: 1, branch: "contributions/test" };
  },
}));
vi.mock("@/lib/github/publish-lesson", () => ({ isPublishConfigured: () => true }));
vi.mock("@/lib/llm/providers", () => ({ getProvider: () => null }));

const reng = lessonSchema.parse(JSON.parse(readFileSync(join(process.cwd(), "content/lessons/ku-kurmanji/reng.json"), "utf8")));
const meta = (id: string) => ({ v: 1, id, createdAt: "2026-11-13", author: { penName: "Mamoste *Stêrk* @someone", teacherId: "t-abcdefghij" }, needsReview: false, madeWith: "hand" });
const add = { ...meta("c-routeadd0001"), kind: "lesson-edit", target: refFor(reng), ops: [{ op: "add-card", after: "c3", card: cardFromConcept(reng, "orange")! }] };
const contributions = [
  add,
  { ...meta("c-routeord0001"), kind: "curriculum", language: "ku-kurmanji", level: 1, lessonIds: ["hejmar", "reng"], base: "0000000000000000" },
  { ...meta("c-routewish001"), kind: "wish", wish: { what: "Bigger [buttons](http://x)", forWhom: "teachers", why: "", howToKnow: "I can tap", area: "phone", locale: "en" } },
];
const CODE = "a-long-enough-studio-code";

function post(url: string, body: unknown, code = CODE) {
  return new Request(`http://localhost${url}`, { method: "POST", headers: { "content-type": "application/json", "x-studio-code": code, "x-forwarded-for": "10.0.0.1" }, body: JSON.stringify(body) });
}

describe("send to the school", () => {
  beforeEach(() => {
    vi.stubEnv("STUDIO_CODE", CODE);
    vi.stubEnv("ACCESS_CODE", "");
    published.length = 0;
  });
  afterEach(() => vi.unstubAllEnvs());

  it("builds one pull request: changed content files, a record per contribution, wishes as Markdown", async () => {
    const pr = contributionPullRequest({
      contributions: contributions.map((c) => c as never),
      loadLesson: (l, id) => (l === "ku-kurmanji" && id === "reng" ? reng : null),
      loadCurriculum: (l) => JSON.parse(readFileSync(join(process.cwd(), `content/curriculum/${l}.json`), "utf8")),
    });
    expect(pr.problems).toEqual([]);
    expect(Object.keys(pr.files).sort()).toEqual([
      "content/curriculum/ku-kurmanji.json",
      "content/lessons/ku-kurmanji/reng.json",
      "contributions/2026-11-13-c-routeadd0001.json",
      "contributions/2026-11-13-c-routeord0001.json",
      "contributions/2026-11-13-c-routewish001.json",
      "contributions/wishes/c-routewish001.md",
    ]);
    const lesson = JSON.parse(Buffer.from(pr.files["content/lessons/ku-kurmanji/reng.json"], "base64").toString());
    expect(lesson.items).toHaveLength(7);
    expect(lesson.version).toBe(reng.version + 1);
    const wish = Buffer.from(pr.files["contributions/wishes/c-routewish001.md"], "base64").toString();
    expect(wish).toContain("Bigger \\[buttons\\]\\(http://x\\)");
    expect(pr.body).toContain("Adds 1 card");
    expect(pr.body).toContain("@​someone");
    expect(pr.body).not.toMatch(/@someone/);
  });

  it("the route checks the code, the body and every contribution, then publishes (mocked)", async () => {
    const { POST } = await import("../../../../app/api/studio/publish-contributions/route");
    const body = { contributions, website: "", permanenceConsent: true, contributionStatement: true };
    expect((await POST(post("/api/studio/publish-contributions", body, "wrong-code-wrong-code"))).status).toBe(401);
    expect((await POST(post("/api/studio/publish-contributions", { ...body, website: "spam" }))).status).toBe(400);
    expect((await POST(post("/api/studio/publish-contributions", { ...body, contributions: [{ ...contributions[2], extra: 1 }] }))).status).toBe(400);
    const nested = { ...add, ops: [{ ...add.ops[0], card: { ...add.ops[0].card, onload: "x" } }] };
    expect((await POST(post("/api/studio/publish-contributions", { ...body, contributions: [nested] }))).status).toBe(400);
    const ok = await POST(post("/api/studio/publish-contributions", body));
    expect(ok.status).toBe(200);
    expect(await ok.json()).toEqual({ prUrl: "https://example.invalid/pr/1", prNumber: 1, branch: "contributions/test" });
    expect(published).toHaveLength(1);
    const ghost = { ...contributions[1], id: "c-routeord0002", lessonIds: ["reng", "no-such-lesson"] };
    expect((await POST(post("/api/studio/publish-contributions", { ...body, contributions: [ghost] }))).status).toBe(409);
  });

  it("the assistant route answers 'use the guided path' when the server has no model", async () => {
    const { POST } = await import("../../../../app/api/studio/contribute/route");
    const r = await POST(post("/api/studio/contribute", { messages: [{ role: "user", content: "x" }], uiLocale: "tr" }));
    expect(r.status).toBe(503);
    expect(await r.json()).toEqual({ error: "no-model", fallback: "guided" });
  });
});
