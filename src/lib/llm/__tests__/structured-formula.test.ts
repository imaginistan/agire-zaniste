/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { describe, expect, it } from "vitest";
import { parseStructuredLesson } from "@/lib/llm/structured-parser";

const base = { language: "ku-kurmanji", level: 3 as const, today: "2026-11-21" };

describe("the lesson studio's structured input with formulas", () => {
  it("keeps a formula with = in it as one field", () => {
    const r = parseStructuredLesson({ ...base, type: "vocabulary", text: "Fizik\n$E = mc^2$ = enerji = ⚡\n$F = m \\cdot a$ = hêz = 💪\nleza = deng = 🔊" });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.lesson.items[0].prompt.text).toBe("$E = mc^2$");
    expect(r.lesson.items[1].prompt.text).toBe("$F = m \\cdot a$");
  });

  it("keeps | and = inside a formula in a question line", () => {
    const r = parseStructuredLesson({ ...base, type: "logic", text: "Matematîk\n? $|x| = 3$ ? | $x = 3$ | $x = 4$\n? 2 + 2 | 4 | 5\n? 3 + 3 | 6 | 7" });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const card = r.lesson.items[0];
    expect(card.prompt.text).toBe("$|x| = 3$ ?");
    expect(card.options?.map((o) => o.text)).toEqual(["$x = 3$", "$x = 4$"]);
  });
});
