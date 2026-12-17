/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { describe, expect, it } from "vitest";
import { checkCredits, creditAsPart, isOwnRecording, servedPath, type Credit } from "@/lib/credits/validate";

const good: Credit = {
  path: "content/assets/ku-kurmanji/sun.png",
  kind: "image",
  title: "Sun",
  creators: [{ name: "A. Artist", role: "illustrator" }],
  source: { name: "Example", url: "https://example.org/sun" },
  licence: "CC0-1.0",
  retrieved: "2026-11-20",
  changes: ["unchanged"],
};
const hash = "a".repeat(64);

function run(credits: Credit[], required: string[] = [good.path], existing: string[] = [good.path], sha256Of = () => hash) {
  return checkCredits({ file: { schemaVersion: "2.0", credits }, required, existing, sha256Of });
}

describe("third-party credits guard", () => {
  it("accepts a complete, allowed entry", () => {
    expect(run([good])).toEqual([]);
  });

  it("requires an entry for every bundled file", () => {
    const problems = run([good], [good.path, "public/fonts/new.woff2"], [good.path, "public/fonts/new.woff2"]);
    expect(problems).toEqual(["public/fonts/new.woff2: bundled third-party file with no entry in CREDITS.json"]);
  });

  it("flags entries whose file is gone", () => {
    expect(run([good], [], [])[0]).toMatch(/stale entry/);
  });

  it("rejects non-commercial and no-derivatives licences", () => {
    const reasons: Record<string, RegExp> = { "CC-BY-NC-4.0": /forbids commercial use/, "CC-BY-ND-4.0": /forbids changed versions/, "CC-BY-NC-SA-4.0": /forbids commercial use/, "CC-BY-NC-ND-4.0": /forbids commercial use/ };
    for (const [licence, reason] of Object.entries(reasons)) {
      expect(run([{ ...good, licence } as unknown as Credit]).join("\n"), licence).toMatch(reason);
    }
  });

  it("makes a person review licences that are not on the allowed list", () => {
    expect(run([{ ...good, licence: "GPL-2.0" } as unknown as Credit]).join("\n")).toMatch(/not on the accepted list/);
    expect(run([{ ...good, licence: "LicenseRef-Something" } as unknown as Credit]).join("\n")).toMatch(/rights are reserved/);
    // The one shared list: a BY-SA 3.0 picture is accepted, with its creators and source.
    expect(run([{ ...good, licence: "CC-BY-SA-3.0" }])).toEqual([]);
  });

  it("blocks sources whose licence forbids bundling in an open repository", () => {
    for (const sourceUrl of ["https://pixabay.com/vectors/x", "https://undraw.co/illustrations", "https://www.freepik.com/free", "https://github.com/Remix-Design/RemixIcon"]) {
      expect(run([{ ...good, source: { name: "x", url: sourceUrl } }]).join("\n"), sourceUrl).toMatch(/is not allowed/);
    }
  });

  it("notices when a credited file changed", () => {
    const problems = run([{ ...good, sha256: "b".repeat(64) }]);
    expect(problems.join("\n")).toMatch(/changed since it was credited/);
    expect(run([{ ...good, sha256: hash }])).toEqual([]);
  });

  it("reports a missing licence file and duplicate entries", () => {
    expect(run([{ ...good, licenceFile: "public/fonts/MISSING.txt" }]).join("\n")).toMatch(/does not exist/);
    expect(run([good, good]).join("\n")).toMatch(/listed twice/);
  });

  it("holds every entry to the provenance rules, naming the file", () => {
    const noCreators = run([{ ...good, licence: "CC-BY-4.0", creators: [] }]).join("\n");
    expect(noCreators).toMatch(/content\/assets\/ku-kurmanji\/sun.png: creators: licence CC-BY-4.0 requires the creators to be named/);
    expect(run([{ ...good, licence: "OFL-1.1", creators: good.creators }]).join("\n")).toMatch(/typefaces and code files only/);
    expect(run([{ ...good, path: "public/fonts/a.woff2", kind: "font", licence: "OFL-1.1" }], ["public/fonts/a.woff2"], ["public/fonts/a.woff2"])).toEqual([]);
  });

  it("reads an old version 1.0 file as a problem to migrate, not a crash", () => {
    const problems = checkCredits({ file: { schemaVersion: "1.0", credits: [] }, required: [], existing: [], sha256Of: () => hash });
    expect(problems.join("\n")).toMatch(/schemaVersion 2.0/);
  });

  it("turns a credit into the part a lesson or an export carries", () => {
    expect(servedPath("public/fonts/a.woff2")).toBe("/fonts/a.woff2");
    expect(servedPath("content/assets/ku/sun.png")).toBe("/content/assets/ku/sun.png");
    const part = creditAsPart({ ...good, sha256: hash, note: "x", licenceFile: "content/assets/LICENSE.txt" });
    expect(part).toEqual({ kind: "image", ref: "/content/assets/ku-kurmanji/sun.png", title: "Sun", creators: good.creators, source: good.source, licence: "CC0-1.0", retrieved: "2026-11-20", changes: ["unchanged"] });
  });

  it("needs no entry for a recording the studio published for a lesson that exists", () => {
    const lessons = new Set(["ku-kurmanji/colours"]);
    expect(isOwnRecording("content/audio/ku-kurmanji/colours/c1.webm", lessons)).toBe(true);
    expect(isOwnRecording("content/audio/ku-kurmanji/other/c1.webm", lessons)).toBe(false);
    expect(isOwnRecording("content/audio/ku-kurmanji/song.mp3", lessons)).toBe(false);
  });

  it("explains a malformed file instead of throwing", () => {
    const problems = checkCredits({ file: { schemaVersion: "2", credits: [] }, required: [], existing: [], sha256Of: () => hash });
    expect(problems.length).toBeGreaterThan(0);
  });
});
