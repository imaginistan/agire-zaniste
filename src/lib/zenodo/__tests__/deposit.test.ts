/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { describe, expect, it } from "vitest";
import { project } from "@config/project";
import { lessonSchema, type Lesson } from "@/content/schema/lesson.schema";
import { pullRequestBody, withAttribution } from "@/lib/github/package-lesson";
import { buildZenodoMetadata, depositLesson, needsDeposit } from "@/lib/zenodo/deposit";

const lesson = (contributor: Record<string, unknown>, extra: Record<string, unknown> = {}): Lesson =>
  lessonSchema.parse({
    schemaVersion: "1.0",
    id: "av-u-xwe",
    language: "ku-kurmanji",
    level: 2,
    type: "song",
    subject: "chemistry",
    title: "Av û xwê",
    description: "Xwê <b>di avê</b> de",
    contributor,
    license: "CC-BY-SA-4.0",
    version: 1,
    createdAt: "2026-11-01",
    needsReview: false,
    rewards: { starsPerCorrect: 2, bonusForPerfect: 3 },
    items: [1, 2, 3].map((i) => ({ id: `l${i}`, prompt: { text: `line ${i}` } })),
    ...extra,
  });

const kurmanji = { code: "ku-kurmanji", name: "Kurmancî", englishName: "Kurdish (Kurmanji)", bcp47: "kmr" } as never;

describe("teacher attribution", () => {
  it("the collective replaces the name and drops the ORCID everywhere", () => {
    const l = withAttribution(lesson({ name: "Real Person", attribution: "collective", orcid: "0000-0002-1825-0097" }));
    expect(l.contributor).toEqual({ name: project.teacherCollective, attribution: "collective", role: undefined });
    const meta = buildZenodoMetadata(l, kurmanji);
    expect(meta.creators).toEqual([{ name: project.teacherCollective }]);
    expect(JSON.stringify(meta)).not.toContain("Real Person");
  });
  it("a pen name never carries an ORCID", () => {
    const l = withAttribution(lesson({ name: "Şivan", attribution: "pseudonym", orcid: "0000-0002-1825-0097" }));
    expect(buildZenodoMetadata(l, kurmanji).creators).toEqual([{ name: "Şivan" }]);
    expect(pullRequestBody(l, 0)).toContain("pseudonym");
  });
  it("a real name keeps the ORCID and the PR notes permanence", () => {
    const l = lesson({ name: "Zelal Aydın", attribution: "name", orcid: "0000-0002-1825-0097" });
    expect(buildZenodoMetadata(l, kurmanji).creators).toEqual([{ name: "Zelal Aydın", orcid: "0000-0002-1825-0097" }]);
    expect(pullRequestBody(l, 0)).toMatch(/cannot be deleted/);
  });
});

describe("zenodo metadata", () => {
  it("links the community and core DOI, escapes HTML and uses ISO 639-3", () => {
    const meta = buildZenodoMetadata(lesson({ name: "T" }), kurmanji, { coreDoi: "10.5281/zenodo.1" });
    expect(meta.upload_type).toBe("lesson");
    expect(meta.language).toBe("kmr");
    expect(meta.communities).toEqual([{ identifier: project.zenodoCommunity }]);
    expect(meta.related_identifiers).toContainEqual({ identifier: "10.5281/zenodo.1", relation: "isPartOf", resource_type: "software", scheme: "doi" });
    expect(meta.description).toContain("&lt;b&gt;");
    expect(meta.description).toContain(project.founderName.replace("&", "&amp;"));
  });
  it("only deposits reviewed lessons, and again only when the version grows", () => {
    const l = lesson({ name: "T" });
    expect(needsDeposit({ ...l, needsReview: true }, {})).toBe(false);
    expect(needsDeposit(l, {})).toBe(true);
    const rec = { recordId: 1, doi: "d", conceptDoi: "c", version: 1, archivedAt: "x" };
    expect(needsDeposit(l, { "ku-kurmanji/av-u-xwe": rec })).toBe(false);
    expect(needsDeposit({ ...l, version: 2 }, { "ku-kurmanji/av-u-xwe": rec })).toBe(true);
  });
});

describe("deposit flow", () => {
  function mockZenodo() {
    const calls: string[] = [];
    const f = (async (url: string, init?: RequestInit) => {
      const method = init?.method ?? "GET";
      calls.push(`${method} ${url.replace("https://z.test", "")}`);
      const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });
      if (method === "POST" && url.endsWith("/depositions")) return json({ id: 10, links: { bucket: "https://z.test/files/b10" } });
      if (url.endsWith("/actions/newversion")) return json({ id: 1, links: { bucket: "", latest_draft: "https://z.test/api/deposit/depositions/11" } });
      if (method === "GET" && url.endsWith("/11")) return json({ id: 11, links: { bucket: "https://z.test/files/b11" }, files: [{ id: "f", filename: "old.json", links: { self: "https://z.test/files/old" } }] });
      if (method === "DELETE") return new Response(null, { status: 204 });
      if (url.endsWith("/actions/publish")) {
        const id = Number(url.split("/").at(-3));
        return json({ id, doi: `10.5072/zenodo.${id}`, conceptdoi: "10.5072/zenodo.9", links: { bucket: "" } });
      }
      return json({});
    }) as unknown as typeof fetch;
    return { calls, f };
  }

  it("creates, uploads, describes and publishes a first version", async () => {
    const { calls, f } = mockZenodo();
    const rec = await depositLesson(lesson({ name: "T" }), kurmanji, undefined, { baseUrl: "https://z.test", token: "t", fetch: f, today: "2026-11-01" });
    expect(calls).toEqual([
      "POST /api/deposit/depositions",
      "PUT /files/b10/av-u-xwe.json",
      "PUT /api/deposit/depositions/10",
      "POST /api/deposit/depositions/10/actions/publish",
    ]);
    expect(rec).toEqual({ recordId: 10, doi: "10.5072/zenodo.10", conceptDoi: "10.5072/zenodo.9", version: 1, archivedAt: "2026-11-01" });
  });

  it("opens a new version, replaces old files and keeps the concept DOI", async () => {
    const { calls, f } = mockZenodo();
    const prev = { recordId: 10, doi: "10.5072/zenodo.10", conceptDoi: "10.5072/zenodo.9", version: 1, archivedAt: "x" };
    const rec = await depositLesson(lesson({ name: "T" }, { version: 2 }), kurmanji, prev, { baseUrl: "https://z.test", token: "t", fetch: f });
    expect(calls.slice(0, 3)).toEqual(["POST /api/deposit/depositions/10/actions/newversion", "GET /api/deposit/depositions/11", "DELETE /files/old"]);
    expect(rec.recordId).toBe(11);
    expect(rec.conceptDoi).toBe("10.5072/zenodo.9");
    expect(rec.version).toBe(2);
  });
});

describe("anonymous teacher id", () => {
  it("is derived from a secret key, verifiable, and tolerant of how the key is typed", async () => {
    const { createTeacherKey, teacherIdFromKey, verifyTeacherKey, TEACHER_ID_PATTERN } = await import("@/lib/teacher-id");
    const key = createTeacherKey();
    expect(key).toMatch(/^[a-z2-7]{4}(-[a-z2-7]{4}){5}$/);
    const id = await teacherIdFromKey(key);
    expect(id).toMatch(TEACHER_ID_PATTERN);
    expect(await verifyTeacherKey(key.toUpperCase().replace(/-/g, " "), id)).toBe(true);
    expect(await verifyTeacherKey(createTeacherKey(), id)).toBe(false);
    expect(createTeacherKey()).not.toBe(key);
  });
  it("is kept for pen names and real names, dropped for the collective", () => {
    const pen = withAttribution(lesson({ name: "Şivan", attribution: "pseudonym", teacherId: "t-k7qa2m3xpe" }));
    expect(pen.contributor.teacherId).toBe("t-k7qa2m3xpe");
    expect(buildZenodoMetadata(pen, kurmanji).description).toContain("t-k7qa2m3xpe");
    const anon = withAttribution(lesson({ name: "Şivan", attribution: "collective", teacherId: "t-k7qa2m3xpe" }));
    expect(JSON.stringify(anon)).not.toContain("t-k7qa2m3xpe");
  });
});

describe("DCO sign-off for studio contributions", () => {
  it("uses the chosen name and teacher id, never a real e-mail", async () => {
    const { signOffLine } = await import("@/lib/github/package-lesson");
    const pen = withAttribution(lesson({ name: "Şivan", attribution: "pseudonym", teacherId: "t-k7qa2m3xpe" }));
    expect(signOffLine(pen)).toBe(`Signed-off-by: Şivan <t-k7qa2m3xpe@${project.slug}.invalid>`);
    const anon = withAttribution(lesson({ name: "Real Person", attribution: "collective", teacherId: "t-k7qa2m3xpe" }));
    expect(signOffLine(anon)).toBe(`Signed-off-by: ${project.teacherCollective} <teacher-collective@${project.slug}.invalid>`);
    expect(pullRequestBody(anon, 0)).toContain("DCO 1.1");
  });
});
