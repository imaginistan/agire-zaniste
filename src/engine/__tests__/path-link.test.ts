/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { describe, expect, it } from "vitest";
import { PATH_LIMITS, type PathFile } from "../guided-path";
import { PATH_LINK_MAX, pathFileFromHash, pathLink, pathLinkPayload } from "../path-link";

const file = (over: Partial<PathFile> = {}): PathFile => ({
  format: "agir-path",
  version: 1,
  title: "Hefteya yekem",
  language: "ku-kurmanji",
  steps: [
    { kind: "lesson", language: "ku-kurmanji", ref: "reng" },
    { kind: "book", language: "ku-kurmanji", ref: "robot-u-tov" },
    { kind: "video", ref: "a-film" },
    { kind: "task", text: "Derkeve derve, darên li dora xwe bijmêre." },
  ],
  ...over,
});

const b64url = (bytes: Uint8Array | Buffer) => Buffer.from(bytes).toString("base64url");
const hashOf = (value: unknown) => `#p=${b64url(Buffer.from(JSON.stringify(value), "utf8"))}`;

describe("path link round trip", () => {
  const cases: [string, PathFile][] = [
    ["Latin with ê î û ş ç", file({ title: "Çêkirina şîrê û kêlekê", steps: [{ kind: "task", text: "Şêr, çûk, îro, û nûçe: êvar." }] })],
    ["Arabic script", file({ title: "مسار التعلّم الأول", language: "ku-sorani", steps: [{ kind: "task", text: "اذهب إلى الخارج وعدّ الأشجار." }] })],
    ["Persian", file({ title: "مسیر نخست", language: "fa", steps: [{ kind: "task", text: "بیرون برو و درخت‌ها را بشمار؛ گچ، پژو، ژاله." }] })],
    ["no steps", file({ steps: [] })],
  ];
  for (const [name, original] of cases) {
    it(`keeps ${name}`, () => {
      const payload = pathLinkPayload(original);
      expect(payload).toMatch(/^[A-Za-z0-9_-]+$/);
      expect(pathFileFromHash(`#p=${payload}`)).toEqual({ ok: true, file: original });
      const link = pathLink(original, "https://example.org", "tr");
      expect(link.ok && link.url).toBe(`https://example.org/tr/path/open#p=${payload}`);
    });
  }

  it("is the same JSON a file holds, in UTF-8, without padding", () => {
    const original = file({ title: "a" });
    const payload = pathLinkPayload(original);
    expect(payload).toBe(b64url(Buffer.from(JSON.stringify(original), "utf8")));
    expect(payload).not.toContain("=");
  });

  it("covers every remainder of three bytes", () => {
    for (let n = 0; n < 6; n++) {
      const title = "x".repeat(n + 1);
      expect(pathFileFromHash(`#p=${pathLinkPayload(file({ title }))}`)).toMatchObject({ ok: true });
    }
  });

  it("drops fields that are not in the path file when writing", () => {
    const dirty = { ...file(), learner: "Elif", steps: [{ kind: "task", text: "x", doneAt: 5, id: "s-1" }] } as unknown as PathFile;
    const back = pathFileFromHash(`#p=${pathLinkPayload(dirty)}`);
    expect(back).toEqual({ ok: true, file: { ...file(), steps: [{ kind: "task", text: "x" }] } });
  });

  it("strips the origin's trailing slash and refuses a link over 8000 characters", () => {
    const link = pathLink(file(), "https://example.org/", "ku-kurmanji");
    expect(link.ok && link.url.startsWith("https://example.org/ku-kurmanji/path/open#p=")).toBe(true);
    const steps = Array.from({ length: PATH_LIMITS.steps }, () => ({ kind: "task" as const, text: "ê".repeat(PATH_LIMITS.task) }));
    expect(pathLink(file({ steps }), "https://example.org", "tr")).toEqual({ ok: false, reason: "too-long" });
    // The limit counts the whole link, not only the payload.
    const edge = file({ title: "t", steps: [{ kind: "task", text: "a" }] });
    const payload = pathLinkPayload(edge).length;
    expect(pathLink(edge, "https://" + "o".repeat(PATH_LINK_MAX - payload - 30), "tr").ok).toBe(true);
    expect(pathLink(edge, "https://" + "o".repeat(PATH_LINK_MAX), "tr").ok).toBe(false);
  });
});

describe("pathFileFromHash refuses", () => {
  const reason = (hash: string) => {
    const r = pathFileFromHash(hash);
    return r.ok ? "ok" : r.reason;
  };
  const good = pathLinkPayload(file());

  it("a missing payload", () => {
    for (const hash of ["", "#", "#p=", "p=", "#q=abc", "#abc", "#P=abc"]) expect(reason(hash)).toBe("missing");
  });

  it("padding, + and /, spaces, percent signs and other keys", () => {
    const std = Buffer.from(JSON.stringify(file({ title: "???>>>" })), "utf8").toString("base64");
    expect(std).toMatch(/[+/=]/);
    expect(reason(`#p=${std}`)).toBe("malformed");
    expect(reason(`#p=${good}=`)).toBe("malformed");
    expect(reason(`#p=${good}==`)).toBe("malformed");
    expect(reason(`#p=${good.slice(0, 8)}+${good.slice(9)}`)).toBe("malformed");
    expect(reason(`#p=${good.slice(0, 8)}/${good.slice(9)}`)).toBe("malformed");
    expect(reason(`#p=${good.slice(0, 8)} ${good.slice(9)}`)).toBe("malformed");
    expect(reason(`#p=${good.slice(0, 8)}%41${good.slice(9)}`)).toBe("malformed");
    expect(reason(`#p=${good}&x=1`)).toBe("malformed");
    expect(reason(`#p=${good}#p=${good}`)).toBe("malformed");
  });

  it("an impossible length and a non-canonical ending", () => {
    expect(reason("#p=A")).toBe("malformed");
    // "QQ" and "QR" both decode to "A" with the standard decoder; only "QQ" is accepted as canonical.
    expect(reason("#p=QR")).toBe("malformed");
  });

  it("input that is too long, before decoding it", () => {
    expect(reason(`#p=${"A".repeat(PATH_LINK_MAX + 1)}`)).toBe("too-long");
    // Too long wins over bad characters: nothing is decoded or scanned past the cap.
    expect(reason(`#p=${"+".repeat(PATH_LINK_MAX + 1)}`)).toBe("too-long");
    expect(reason(`#p=${"A".repeat(PATH_LINK_MAX)}`)).not.toBe("too-long");
  });

  it("bytes that are not UTF-8", () => {
    expect(reason(`#p=${b64url(Buffer.from([0xff, 0xfe, 0xfd]))}`)).toBe("malformed");
    expect(reason(`#p=${b64url(Buffer.concat([Buffer.from("{\"a\":\""), Buffer.from([0xc3, 0x28]), Buffer.from("\"}")]))}`)).toBe("malformed");
    expect(reason(`#p=${b64url(Buffer.concat([Buffer.from("{\"a\":\""), Buffer.from([0xed, 0xa0, 0x80]), Buffer.from("\"}")]))}`)).toBe("malformed");
  });

  it("valid base64url that is not JSON", () => {
    for (const text of ["hello world", "{", "{\"format\":", "undefined"]) expect(reason(`#p=${b64url(Buffer.from(text))}`)).toBe("malformed");
  });

  it("JSON that is not a path file", () => {
    expect(reason(hashOf(null))).toBe("invalid");
    expect(reason(hashOf([]))).toBe("invalid");
    expect(reason(hashOf("text"))).toBe("invalid");
    expect(reason(hashOf({ nope: 1 }))).toBe("invalid");
    expect(reason(hashOf({ ...file(), format: "other" }))).toBe("invalid");
    expect(reason(hashOf({ ...file(), version: 2 }))).toBe("invalid");
    expect(reason(hashOf({ ...file(), title: "" }))).toBe("invalid");
    expect(reason(hashOf(file({ title: "t".repeat(PATH_LIMITS.title + 1) })))).toBe("invalid");
    expect(reason(hashOf(file({ title: "t".repeat(PATH_LIMITS.title) })))).toBe("ok");
    expect(reason(hashOf(file({ steps: Array.from({ length: PATH_LIMITS.steps + 1 }, () => ({ kind: "task" as const, text: "x" })) })))).toBe("invalid");
    expect(reason(hashOf(file({ steps: Array.from({ length: PATH_LIMITS.steps }, () => ({ kind: "task" as const, text: "x" })) })))).toBe("ok");
    expect(reason(hashOf({ ...file(), steps: [{ kind: "game", ref: "x" }] }))).toBe("invalid");
    expect(reason(hashOf({ ...file(), steps: [{ kind: "lesson", ref: "x" }] }))).toBe("invalid");
    expect(reason(hashOf({ ...file(), steps: [{ kind: "lesson", language: "ku", ref: "../etc/passwd" }] }))).toBe("invalid");
    expect(reason(hashOf({ ...file(), steps: [{ kind: "task", text: "" }] }))).toBe("invalid");
  });

  it("never throws, whatever it is given", () => {
    for (const hash of ["#p=\u0000", "#p=é", "#p=" + "\ud800", "#p=__proto__", undefined as unknown as string, 5 as unknown as string]) {
      expect(() => pathFileFromHash(hash)).not.toThrow();
    }
  });
});

describe("extra fields are stripped, as they are for a file", () => {
  it("drops a learner label, done marks, ids and unknown keys at both levels", () => {
    const result = pathFileFromHash(
      hashOf({
        ...file({ steps: [{ kind: "task", text: "x" }] }),
        learner: "Elif",
        email: "a@b.c",
        id: "p-0123456789abcdef",
        steps: [{ kind: "task", text: "x", doneAt: 9, id: "s-aaaaaaaa", note: "private" }],
      }),
    );
    expect(result).toEqual({ ok: true, file: { ...file(), steps: [{ kind: "task", text: "x" }] } });
    expect(JSON.stringify(result)).not.toMatch(/Elif|email|doneAt|private/);
  });

  it("does not let a __proto__ key through", () => {
    const text = '{"__proto__":{"polluted":true},"format":"agir-path","version":1,"title":"t","language":"tr","steps":[]}';
    const result = pathFileFromHash(`#p=${b64url(Buffer.from(text))}`);
    expect(result.ok).toBe(true);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    if (result.ok) expect(Object.keys(result.file).sort()).toEqual(["format", "language", "steps", "title", "version"]);
  });
});
