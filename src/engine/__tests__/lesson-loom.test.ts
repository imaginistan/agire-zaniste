/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { describe, expect, it } from "vitest";
import { LOOM_WIDTH, LOOM_YARN, weaveLesson } from "@/engine/lesson-loom";

const card = (id: string, text: string, audio = false) => ({ id, prompt: { text, audioUrl: null, ...(audio ? { audioData: "data:audio/webm;base64,AA" } : {}) } });

describe("lesson loom", () => {
  it("weaves an empty warp for no lesson and a band per card", () => {
    expect(weaveLesson(null).woven).toBe(0);
    const one = weaveLesson({ type: "song", items: [card("a", "Sêv sor e")] } as never);
    const three = weaveLesson({ type: "song", items: [card("a", "Sêv sor e"), card("b", "Dar kesk e"), card("c", "Ezman şîn e")] } as never);
    expect(three.rows.length - one.rows.length).toBe(12);
    expect(three.rows.every((r) => r.length === LOOM_WIDTH)).toBe(true);
    expect(three.rows.join("").split("").every((ch) => ch === "." || ch in LOOM_YARN)).toBe(true);
  });
  it("is deterministic and lights up recorded cards", () => {
    const a = weaveLesson({ type: "song", items: [card("a", "Sêv sor e")] } as never);
    const b = weaveLesson({ type: "song", items: [card("a", "Sêv sor e")] } as never);
    expect(a.rows).toEqual(b.rows);
    const lit = weaveLesson({ type: "song", items: [card("a", "Sêv sor e", true)] } as never);
    expect(lit.recorded).toBe(1);
    expect(lit.rows.join("")).toMatch(/[abcde]/);
    expect(a.rows.slice(2, 7).join("")).not.toMatch(/[abcde]/);
    expect(weaveLesson({ type: "song", items: [card("a", "Dar kesk e")] } as never).rows).not.toEqual(a.rows);
  });
});
