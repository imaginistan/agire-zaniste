/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { lessonSchema, type Lesson } from "@/content/schema/lesson.schema";
import { accessToken, cookieSecure, inviteCodeFromHash, MAX_INVITE_LENGTH, safeNextPath } from "@/lib/access/access-code";
import { LessonPackageError, assertPathComponent, audioFromDataUri, markdownText, packageLesson, pullRequestBody, signOffLine } from "@/lib/github/package-lesson";
import { readBodyLimited, readJsonLimited } from "@/lib/http/read-body";
import { GLOBAL_FACTOR, clientAddress, rateLimitKey } from "@/lib/rate-limit";
import { contentSecurityPolicy, mediaSources, securityHeaders } from "@/lib/security/headers";
import { safeEqual } from "@/lib/security/safe-equal";
import { MIN_STUDIO_CODE_LENGTH, studioAccess } from "@/lib/studio/access";

const ORIGIN = "https://school.example";

describe("unlock redirect target", () => {
  it("keeps same-origin paths", () => {
    expect(safeNextPath("/tr/learn?x=1#y", ORIGIN)).toBe("/tr/learn?x=1#y");
    expect(safeNextPath("/", ORIGIN)).toBe("/");
    expect(safeNextPath("tr/studio", ORIGIN)).toBe("/tr/studio");
  });
  it("refuses every way out to another origin", () => {
    for (const next of ["//evil.example", "/\\evil.example", "/\\\\evil.example", "/\t/evil.example", "https://evil.example/", "http://school.example/", "javascript:alert(1)", "\\\\evil.example"]) {
      expect(safeNextPath(next, ORIGIN), JSON.stringify(next)).toBe("/");
    }
  });
  it("marks the access cookie Secure in production even behind a plain-http proxy", () => {
    expect(cookieSecure("http://internal:3000", { NODE_ENV: "production" })).toBe(true);
    expect(cookieSecure("http://localhost:3000", { NODE_ENV: "development" })).toBe(false);
    expect(cookieSecure("https://school.example", {})).toBe(true);
  });
  it("compares secrets in constant time and correctly", async () => {
    expect(await safeEqual("abc", "abc")).toBe(true);
    expect(await safeEqual("abc", "abd")).toBe(false);
    expect(await safeEqual("abc", "abcd")).toBe(false);
    expect(await safeEqual("", "")).toBe(true);
  });
});

describe("invite link code", () => {
  it("reads the code from the fragment, decoded and trimmed", () => {
    expect(inviteCodeFromHash("#sample-code-42")).toBe("sample-code-42");
    expect(inviteCodeFromHash("sample-code-42")).toBe("sample-code-42");
    expect(inviteCodeFromHash("#p=eyJmb3JtYXQiOiJhZ2lyLXBhdGgifQ")).toBeNull();
    expect(inviteCodeFromHash("#%20s%C3%AAv%2042%20")).toBe("sêv 42");
  });
  it("gives nothing for an empty, malformed, oversized or multi-code fragment", () => {
    expect(inviteCodeFromHash("")).toBeNull();
    expect(inviteCodeFromHash("#")).toBeNull();
    expect(inviteCodeFromHash("#%20")).toBeNull();
    expect(inviteCodeFromHash("#%E0%A4%A")).toBeNull();
    expect(inviteCodeFromHash("#one,two")).toBeNull();
    expect(inviteCodeFromHash("#a%0Ab")).toBeNull();
    expect(inviteCodeFromHash("#" + "a".repeat(MAX_INVITE_LENGTH))).toBe("a".repeat(MAX_INVITE_LENGTH));
    expect(inviteCodeFromHash("#" + "a".repeat(MAX_INVITE_LENGTH + 1))).toBeNull();
  });
});

describe("rate-limit key", () => {
  const h = (headers: Record<string, string>) => new Headers(headers);
  it("never trusts a client-supplied X-Forwarded-For by default", () => {
    expect(clientAddress(h({ "x-forwarded-for": "1.2.3.4" }), {})).toBeNull();
    const a = rateLimitKey(h({ "x-forwarded-for": "1.2.3.4" }), "sign", 60, {});
    const b = rateLimitKey(h({ "x-forwarded-for": "5.6.7.8" }), "sign", 60, {});
    expect(a.key).toBe(b.key);
    expect(a.max).toBe(60 * GLOBAL_FACTOR);
  });
  it("takes the address the trusted proxies saw, counted from the right", () => {
    const forged = h({ "x-forwarded-for": "6.6.6.6, 1.2.3.4" });
    expect(clientAddress(forged, { TRUSTED_PROXY_HOPS: "1" })).toBe("1.2.3.4");
    expect(clientAddress(h({ "x-forwarded-for": "6.6.6.6, 1.2.3.4, 10.0.0.2" }), { TRUSTED_PROXY_HOPS: "2" })).toBe("1.2.3.4");
    expect(clientAddress(h({ "x-forwarded-for": "1.2.3.4" }), { TRUSTED_PROXY_HOPS: "2" })).toBeNull();
    expect(clientAddress(h({}), { TRUSTED_PROXY_HOPS: "1" })).toBeNull();
  });
  it("uses the platform's own header when there is one", () => {
    expect(clientAddress(h({ "x-vercel-forwarded-for": "9.9.9.9", "x-forwarded-for": "6.6.6.6" }), { VERCEL: "1" })).toBe("9.9.9.9");
    expect(clientAddress(h({ "cf-connecting-ip": "2001:db8::1", "x-forwarded-for": "6.6.6.6" }), { CLIENT_IP_HEADER: "CF-Connecting-IP" })).toBe("2001:db8::1");
    expect(clientAddress(h({ "cf-connecting-ip": "not an ip" }), { CLIENT_IP_HEADER: "cf-connecting-ip" })).toBeNull();
    expect(rateLimitKey(h({ "x-real-ip": "9.9.9.9" }), "unlock", 20, { VERCEL: "1" })).toEqual({ key: "unlock:9.9.9.9", max: 20 });
  });
});

describe("size-limited bodies", () => {
  const streamed = (bytes: number) =>
    new Request("https://x.invalid/api", {
      method: "POST",
      body: new ReadableStream({
        start(controller) {
          for (let sent = 0; sent < bytes; sent += 1024) controller.enqueue(new Uint8Array(Math.min(1024, bytes - sent)).fill(0x61));
          controller.close();
        },
      }),
      duplex: "half",
    } as RequestInit);
  it("stops reading a chunked body at the limit", async () => {
    const result = await readBodyLimited(streamed(50_000), 10_000);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.response.status).toBe(413);
    expect((await readBodyLimited(streamed(5_000), 10_000)).ok).toBe(true);
  });
  it("refuses a declared length above the limit and answers 400 to broken JSON", async () => {
    const big = new Request("https://x.invalid/api", { method: "POST", body: "{}", headers: { "content-length": "999999" } });
    const r = await readJsonLimited(big, 1000);
    expect(!r.ok && r.response.status).toBe(413);
    const broken = await readJsonLimited(new Request("https://x.invalid/api", { method: "POST", body: "{not json" }), 1000);
    expect(!broken.ok && broken.response.status).toBe(400);
  });
});

describe("studio authorisation", () => {
  const CODE = "kevok-li-ser-ava-1";
  const req = (headers: Record<string, string> = {}) => new Request("https://school.example/api/studio/generate", { method: "POST", headers });
  it("is not configured without a gate or a studio code", async () => {
    const access = await studioAccess(req(), {});
    expect(access.state).toBe("not-configured");
    expect(access.response?.status).toBe(503);
    // A code that is too short to resist guessing counts as no code.
    expect((await studioAccess(req(), { STUDIO_CODE: "x".repeat(MIN_STUDIO_CODE_LENGTH - 1) })).state).toBe("not-configured");
  });
  it("opens with the right studio code only", async () => {
    expect((await studioAccess(req(), { STUDIO_CODE: CODE })).response?.status).toBe(401);
    const wrong = await studioAccess(req({ "x-studio-code": "nope", "x-real-ip": "10.1.1.1" }), { STUDIO_CODE: CODE, CLIENT_IP_HEADER: "x-real-ip" });
    expect(wrong.wrongCode).toBe(true);
    expect((await studioAccess(req({ "x-studio-code": CODE }), { STUDIO_CODE: CODE })).state).toBe("open");
  });
  it("opens for a request that passed the private gate", async () => {
    const cookie = `school_access=${await accessToken("gate-code")}`;
    expect((await studioAccess(req({ cookie }), { ACCESS_CODE: "gate-code" })).state).toBe("open");
    expect((await studioAccess(req({ cookie: "school_access=forged" }), { ACCESS_CODE: "gate-code" })).state).toBe("not-configured");
  });
  it("stops guessing after ten wrong codes from one address", async () => {
    const env = { STUDIO_CODE: CODE, CLIENT_IP_HEADER: "x-real-ip" };
    const from = (code: string) => req({ "x-studio-code": code, "x-real-ip": "10.9.9.9" });
    for (let i = 0; i < 10; i++) await studioAccess(from(`guess-${i}`), env);
    const blocked = await studioAccess(from(CODE), env);
    expect(blocked.response?.status).toBe(429);
  });
});

describe("lesson language and paths", () => {
  const reng = JSON.parse(readFileSync(join(process.cwd(), "content/lessons/ku-kurmanji/reng.json"), "utf8")) as Lesson;
  it("accepts only safe language codes and media paths under /content/", () => {
    expect(lessonSchema.safeParse(reng).success).toBe(true);
    for (const language of ["$(curl x.y|sh)", "../x", "KU", "ku kurmanji", "ku/kurmanji", "k"]) {
      expect(lessonSchema.safeParse({ ...reng, language }).success, language).toBe(false);
    }
    const withUrl = (imageUrl: string) => ({ ...reng, items: reng.items.map((c, i) => (i === 0 ? { ...c, prompt: { ...c.prompt, imageUrl } } : c)) });
    expect(lessonSchema.safeParse(withUrl("/content/assets/ku-kurmanji/sun.png")).success).toBe(true);
    for (const url of ["https://tracker.example/p.gif", "//tracker.example/p.gif", "/content/../api/x", "/content/%2e%2e/x.png", "/icons/x.png", "data:image/png;base64,AAAA"]) {
      expect(lessonSchema.safeParse(withUrl(url)).success, url).toBe(false);
    }
  });
  it("refuses unsafe path components before they reach git", () => {
    expect(assertPathComponent("ku-kurmanji", "language")).toBe("ku-kurmanji");
    for (const [value, kind] of [["..", "name"], ["a/b", "name"], ["$(x)", "language"], ["", "name"]] as const) {
      expect(() => assertPathComponent(value, kind)).toThrow(LessonPackageError);
    }
  });
  it("checks recordings by type and magic bytes", () => {
    const b64 = (bytes: number[]) => Buffer.from(Uint8Array.from([...bytes, ...new Array(30).fill(0)])).toString("base64");
    expect(audioFromDataUri(`data:audio/webm;codecs=opus;base64,${b64([0x1a, 0x45, 0xdf, 0xa3])}`).extension).toBe("webm");
    expect(audioFromDataUri(`data:audio/ogg;base64,${b64([0x4f, 0x67, 0x67, 0x53])}`).extension).toBe("ogg");
    expect(audioFromDataUri(`data:audio/mp4;base64,${b64([0, 0, 0, 0x20, 0x66, 0x74, 0x79, 0x70])}`).extension).toBe("m4a");
    // An executable or HTML disguised as a recording, an unknown type, or broken base64.
    expect(() => audioFromDataUri(`data:audio/webm;base64,${b64([0x4d, 0x5a, 0x90, 0])}`)).toThrow(LessonPackageError);
    expect(() => audioFromDataUri(`data:audio/webm;base64,${Buffer.from("<html><script>x</script></html>").toString("base64")}`)).toThrow(LessonPackageError);
    expect(() => audioFromDataUri(`data:audio/x-evil;base64,${b64([0x1a, 0x45, 0xdf, 0xa3])}`)).toThrow(LessonPackageError);
    expect(() => audioFromDataUri("data:audio/webm;base64,!!!!")).toThrow(LessonPackageError);
  });
  it("packages a lesson with its recordings into safe paths", () => {
    const webm = `data:audio/webm;base64,${Buffer.from(Uint8Array.from([0x1a, 0x45, 0xdf, 0xa3, ...new Array(40).fill(1)])).toString("base64")}`;
    const draft = { ...reng, items: reng.items.map((c, i) => (i === 0 ? { ...c, prompt: { ...c.prompt, audioData: webm } } : c)) };
    const pkg = packageLesson(draft);
    expect(Object.keys(pkg.files).sort()).toEqual([`content/audio/ku-kurmanji/reng/${reng.items[0].id}.webm`, "content/lessons/ku-kurmanji/reng.json"]);
  });
  it("keeps teacher text from adding Markdown, mentions or commit trailers", () => {
    expect(markdownText("[click](https://evil) @everyone ![x](y)\n# h")).not.toMatch(/(^|[^\\])\[|@e|\n/);
    const lesson = { ...reng, contributor: { ...reng.contributor, name: "Ana\nSigned-off-by: Someone <x@y>", attribution: "name" as const } };
    expect(signOffLine(lesson).split("\n")).toHaveLength(1);
    expect(pullRequestBody({ ...lesson, title: "@org/team look" }, 0)).not.toContain("@org");
  });
});

describe("security headers", () => {
  const policy = contentSecurityPolicy({ production: true, mediaHosts: [".archive.org", "archive.org"] });
  it("forbids framing, plugins and foreign scripts", () => {
    expect(policy).toContain("frame-ancestors 'none'");
    expect(policy).toContain("object-src 'none'");
    expect(policy).toMatch(/script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval';/);
    expect(policy).not.toContain("'unsafe-eval'");
    expect(policy).toContain("media-src 'self' data: blob: https://*.archive.org https://archive.org");
  });
  it("adds HSTS only in production and names the microphone as the only device", () => {
    const names = (production: boolean) => securityHeaders({ production, mediaHosts: [] }).map((h) => h.key);
    expect(names(true)).toContain("Strict-Transport-Security");
    expect(names(false)).not.toContain("Strict-Transport-Security");
    const permissions = securityHeaders({ production: true, mediaHosts: [] }).find((h) => h.key === "Permissions-Policy")!.value;
    expect(permissions).toContain("microphone=(self)");
    expect(permissions).toContain("camera=()");
  });
  it("ignores malformed media hosts and connect sources", () => {
    expect(mediaSources(["peertube.example.org", "bad host;", "'unsafe-inline'"])).toEqual(["https://peertube.example.org"]);
    const extra = contentSecurityPolicy({ production: true, mediaHosts: [], connectExtra: "http://192.168.1.10:11434 'unsafe-eval' *" });
    expect(extra).toContain("http://192.168.1.10:11434");
    expect(extra).not.toMatch(/connect-src[^;]*'unsafe-eval'/);
  });
});
