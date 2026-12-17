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
import { utf8 } from "@/credentials/encoding";
import { PACKAGE_MEDIA_ROOT, lessonAt, lessonsIn, packageMediaUrl, storableMediaType, withPackageMedia } from "@/lib/agir/lessons";

const PATH = "content/lessons/ku-kurmanji/reng.json";
const real = new Uint8Array(readFileSync(join(process.cwd(), PATH)));

describe("what a package may bring", () => {
  it("accepts a real lesson at its own path", () => {
    const lesson = lessonAt(PATH, real);
    expect(lesson?.id).toBe("reng");
    expect(lessonsIn(new Map([[PATH, real]]))).toEqual([{ path: PATH, id: "reng", language: "ku-kurmanji", level: 1, title: lesson!.title }]);
  });

  it("still reads a package made before levels, whose lessons sit in an old folder", () => {
    const old = "content/lessons/ku-kurmanji/3-6/reng.json";
    expect(lessonAt(old, real)?.id).toBe("reng");
    expect(lessonAt("content/lessons/ku-kurmanji/7-10/reng.json", real)?.id).toBe("reng");
    expect(lessonAt("content/lessons/ku-kurmanji/3-6/other.json", real)).toBeNull();
    expect(lessonAt("content/lessons/ku-kurmanji/a/b/reng.json", real)).toBeNull();
  });

  it("refuses a lesson that sits at another lesson's path", () => {
    expect(lessonAt("content/lessons/ku-kurmanji/other.json", real)).toBeNull();
    expect(lessonAt("content/lessons/ku-sorani/reng.json", real)).toBeNull();
    expect(lessonAt("content/index.json", real)).toBeNull();
    expect(lessonAt("lessons/ku-kurmanji/3-6/reng.json", real)).toBeNull();
  });

  it("refuses anything that is not a valid lesson", () => {
    expect(lessonAt(PATH, utf8("{"))).toBeNull();
    expect(lessonAt(PATH, utf8(JSON.stringify({ id: "reng", language: "ku-kurmanji", level: 1 })))).toBeNull();
    expect(lessonAt(PATH, new Uint8Array([0xff, 0xfe, 0xfd]))).toBeNull();
    expect(lessonsIn(new Map([[PATH, utf8("[]")], ["content/audio/a.ogg", new Uint8Array([1])]]))).toEqual([]);
  });

  it("stores only inert media, and only in the media folders", () => {
    expect(storableMediaType("content/audio/ku-kurmanji/reng/1.ogg")).toBe("audio/ogg");
    expect(storableMediaType("content/assets/ku-sorani/sun.PNG")).toBe("image/png");
    for (const path of ["content/assets/x.svg", "content/assets/x.html", "content/audio/x.js", "content/index.json", "content/lexicon.json", "content/lessons/ku-kurmanji/reng.json", "sw.js", "content/tv/media/a.mp4", "content/audio/noextension"]) {
      expect(storableMediaType(path), path).toBeNull();
    }
  });

  it("keeps a package's media in the package's own folder, never at an official path", () => {
    const digest = "a".repeat(64);
    expect(packageMediaUrl(digest, "content/audio/ku-kurmanji/reng/c1.webm")).toBe(`${PACKAGE_MEDIA_ROOT}/${digest}/content/audio/ku-kurmanji/reng/c1.webm`);
    for (const path of ["content/audio/%2e%2e/%2e%2e/icons/x.png", "content/audio/../../icons/x.png", "/content/audio/x.webm", "content\\audio\\x.webm"]) {
      expect(packageMediaUrl(digest, path), path).toBeNull();
    }
    expect(packageMediaUrl("../../x", "content/audio/a.webm")).toBeNull();
    // The WHATWG URL parser turns %2e%2e into ".." — exactly what the allow-list keeps out.
    expect(new URL("/content/audio/%2e%2e/%2e%2e/icons/x.png", "https://x.invalid").pathname).toBe("/icons/x.png");
  });

  it("points a received lesson's media at its package folder", () => {
    const lesson = lessonAt(PATH, real)!;
    const digest = "b".repeat(64);
    const audio = "content/audio/ku-kurmanji/reng/c1.webm";
    const withAudio = { ...lesson, items: lesson.items.map((c, i) => (i === 0 ? { ...c, prompt: { ...c.prompt, audioUrl: `/${audio}` } } : c)) };
    const moved = withPackageMedia(withAudio, digest, new Set([PATH, audio]));
    expect(moved.items[0].prompt.audioUrl).toBe(`/content/agir/${digest}/${audio}`);
    // A URL to a file the package does not carry stays as it is (an official file of this school).
    const kept = withPackageMedia(withAudio, digest, new Set([PATH]));
    expect(kept.items[0].prompt.audioUrl).toBe(`/${audio}`);
  });
});
