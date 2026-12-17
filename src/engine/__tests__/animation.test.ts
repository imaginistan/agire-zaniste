/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { describe, expect, it } from "vitest";
import { activeClips, applyMove, filmLength, hitTest, newScene, poseAt, removeKeyframe, sceneSchema, setKeyframe, type Actor } from "@/engine/animation";
import { narrationFileName, narrationKey } from "@/lib/storage/narration-store";
import { asciiFileName } from "@/lib/storage/save-blob";

const actor = (frames: Actor["keyframes"], flip = false): Actor => ({ id: "a", art: "🐱", name: "Belek", flip, keyframes: frames });
const at = (t: number, x: number, y = 0.6) => ({ t, x, y, scale: 1, rotate: 0 });

describe("animation keyframes", () => {
  it("holds before the first and after the last keyframe, eases in between", () => {
    const a = actor([at(1, 0.2), at(3, 0.8)]);
    expect(poseAt(a, 0).x).toBe(0.2);
    expect(poseAt(a, 5).x).toBe(0.8);
    expect(poseAt(a, 2).x).toBeCloseTo(0.5, 5);
    expect(poseAt(a, 1.2).x).toBeLessThan(0.2 + 0.6 * 0.1);
  });
  it("replaces a keyframe at the same moment and keeps time order", () => {
    let a = actor([at(0, 0.1)]);
    a = setKeyframe(a, at(2, 0.9));
    a = setKeyframe(a, at(1, 0.5));
    a = setKeyframe(a, at(1.02, 0.6));
    expect(a.keyframes.map((k) => [k.t, k.x])).toEqual([[0, 0.1], [1.02, 0.6], [2, 0.9]]);
    expect(removeKeyframe(a, 1).keyframes).toHaveLength(2);
    expect(removeKeyframe(actor([at(0, 0.1)]), 0).keyframes).toHaveLength(1);
  });
  it("adds ready-made movements from where the character is", () => {
    const walked = applyMove(actor([at(0, 0.2)]), "walk", 1, 60);
    expect(poseAt(walked, 1).x).toBeCloseTo(0.2);
    expect(poseAt(walked, 3).x).toBeCloseTo(0.65);
    const back = applyMove(actor([at(0, 0.8)], true), "walk", 0, 60);
    expect(poseAt(back, 2).x).toBeCloseTo(0.35);
    const jump = applyMove(actor([at(0, 0.5)]), "jump", 0, 60);
    expect(poseAt(jump, 0.4).y).toBeCloseTo(0.38);
    expect(poseAt(jump, 0.8).y).toBeCloseTo(0.6);
    expect(poseAt(applyMove(actor([at(0, 0.5)]), "enter", 0, 60), 0).x).toBe(-0.2);
    expect(poseAt(applyMove(actor([at(0, 0.5)]), "spin", 0, 60), 1).rotate).toBe(360);
    expect(applyMove(actor([at(0, 0.5)]), "exit", 59, 60).keyframes.every((k) => k.t <= 60)).toBe(true);
  });
});

describe("scenes", () => {
  it("validates, finds characters under a finger and fits every voice clip", () => {
    const scene = { ...newScene("film-1", "Test"), actors: [actor([at(0, 0.5)])], clips: [{ id: "c1", actorId: "a", start: 7, durationMs: 3000, caption: "Silav!" }] };
    expect(sceneSchema.safeParse(scene).success).toBe(true);
    expect(sceneSchema.safeParse({ ...scene, duration: 999 }).success).toBe(false);
    expect(hitTest(scene, 0, 0.52, 0.6, 0.16)?.id).toBe("a");
    expect(hitTest(scene, 0, 0.9, 0.2, 0.16)).toBeUndefined();
    expect(filmLength(scene)).toBe(10);
    expect(activeClips(scene, 8).map((c) => c.id)).toEqual(["c1"]);
    expect(activeClips(scene, 6.9)).toEqual([]);
  });
});

describe("narration keys", () => {
  it("name files so maintainers know where they belong", () => {
    expect(narrationKey.bookPage("ku-sorani", "robot-u-tow", 0)).toBe("book:ku-sorani/robot-u-tow/p1");
    expect(narrationFileName(narrationKey.videoTrack("rengen-kilime", "ku-zazaki"), "webm")).toBe("video-rengen-kilime-ku-zazaki.webm");
  });
});

describe("download names", () => {
  it("keep only letters every browser accepts", () => {
    expect(asciiFileName("Belek dimeşe!", "agire-film")).toBe("belek-dimese");
    expect(asciiFileName("Çûk û Stêrk", "x")).toBe("cuk-u-sterk");
    expect(asciiFileName("Işık", "x")).toBe("isik");
    expect(asciiFileName("ڕۆبۆت و تۆو", "agire-film")).toBe("agire-film");
  });
});

