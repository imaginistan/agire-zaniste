/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { describe, expect, it } from "vitest";
import { MAX_BOX_ENTRIES, addToBox, boxKey, buildProgramme, nextTrack, parseBookKey, parseBox, previousTrack, removeFromBox, renameInBox } from "@/engine/radio";

describe("radio tower", () => {
  it("reads the elders' box defensively", () => {
    expect(parseBox(null)).toEqual([]);
    expect(parseBox([{ id: "abc123", title: "Çîroka dapîrê" }, { id: "abc123", title: "twice" }, { id: "../x", title: "bad id" }, "junk", { id: "def456" }])).toEqual([
      { id: "abc123", title: "Çîroka dapîrê" },
      { id: "def456", title: "" },
    ]);
  });

  it("adds, renames and removes entries without touching the others", () => {
    let box = addToBox([], "aaaaaa", "Lorî");
    box = addToBox(box, "bbbbbb", "Çîrok");
    expect(addToBox(box, "aaaaaa", "again")).toBe(box);
    expect(renameInBox(box, "bbbbbb", "Çîroka rovî")).toEqual([{ id: "aaaaaa", title: "Lorî" }, { id: "bbbbbb", title: "Çîroka rovî" }]);
    expect(removeFromBox(box, "aaaaaa")).toEqual([{ id: "bbbbbb", title: "Çîrok" }]);
    expect(renameInBox(box, "aaaaaa", "x".repeat(500))[0].title.length).toBe(80);
  });

  it("stops accepting entries when the box is full", () => {
    let box = parseBox([]);
    for (let i = 0; i < MAX_BOX_ENTRIES + 5; i++) box = addToBox(box, `entry${String(i).padStart(3, "0")}`, "");
    expect(box.length).toBe(MAX_BOX_ENTRIES);
  });

  it("understands book page keys and nothing else", () => {
    expect(parseBookKey("book:ku-kurmanji/pisika-belek/p3")).toEqual({ language: "ku-kurmanji", bookId: "pisika-belek", page: 3 });
    expect(parseBookKey("video:rengen-kilime/tr")).toBeNull();
    expect(parseBookKey("book:ku-kurmanji/pisika-belek/px")).toBeNull();
  });

  it("plays the elders first, then each book page by page, and only what was recorded", () => {
    const box = [{ id: "aaaaaa", title: "Lorî" }, { id: "bbbbbb", title: "Not recorded yet" }, { id: "cccccc", title: "Çîrok" }];
    const programme = buildProgramme(box, ["book:ku-kurmanji/b/p10", boxKey("cccccc"), "book:ku-kurmanji/b/p2", "video:x/tr", boxKey("aaaaaa"), "book:ku-kurmanji/a/p1", boxKey("zzzzzz")]);
    expect(programme.map((t) => t.key)).toEqual(["radio:aaaaaa", "radio:cccccc", "book:ku-kurmanji/a/p1", "book:ku-kurmanji/b/p2", "book:ku-kurmanji/b/p10"]);
    expect(programme[0]).toEqual({ key: "radio:aaaaaa", kind: "elder", title: "Lorî" });
    expect(programme[2]).toEqual({ key: "book:ku-kurmanji/a/p1", kind: "book", title: "a", language: "ku-kurmanji", page: 1 });
  });

  it("moves through the programme and ends instead of looping", () => {
    expect(nextTrack(0, 3)).toBe(1);
    expect(nextTrack(2, 3)).toBeNull();
    expect(nextTrack(0, 0)).toBeNull();
    expect(previousTrack(2)).toBe(1);
    expect(previousTrack(0)).toBe(0);
  });
});
