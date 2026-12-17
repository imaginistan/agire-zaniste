/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { describe, expect, it } from "vitest";
import { MAX_TEX_LENGTH, hasFormula, mapTextSegments, plainText, splitFormulas, splitOutsideFormulas, type Segment } from "@/engine/formula";

const text = (t: string): Segment => ({ kind: "text", text: t });
const inline = (tex: string): Segment => ({ kind: "math", tex, display: false });
const display = (tex: string): Segment => ({ kind: "math", tex, display: true });

describe("formula tokenizer", () => {
  it("returns plain text untouched", () => {
    expect(splitFormulas("")).toEqual([]);
    expect(splitFormulas("Birûsk dibiriqe.")).toEqual([text("Birûsk dibiriqe.")]);
    expect(hasFormula("no formula here")).toBe(false);
  });

  it("finds inline and display formulas between text", () => {
    expect(splitFormulas("Leza ye $v = d/t$ li ser rêyê.")).toEqual([text("Leza ye "), inline("v = d/t"), text(" li ser rêyê.")]);
    expect(splitFormulas("Bi:\n$$E = mc^2$$\nTemam")).toEqual([text("Bi:\n"), display("E = mc^2"), text("\nTemam")]);
    expect(splitFormulas("$a$ û $b$")).toEqual([inline("a"), text(" û "), inline("b")]);
    expect(hasFormula("$x$")).toBe(true);
  });

  it("does not turn money into mathematics", () => {
    for (const money of ["5 $ and 10 $", "It costs $5 and $10 today", "5$ or 10$", "$ 5 $", "Pay $5, then $10."]) {
      expect(splitFormulas(money)).toEqual([text(money)]);
    }
    expect(splitFormulas("a $5, $10 b")).toEqual([text("a $5, $10 b")]);
  });

  it("requires no space after the opening and none before the closing delimiter", () => {
    expect(splitFormulas("$ x$")).toEqual([text("$ x$")]);
    expect(splitFormulas("$x $")).toEqual([text("$x $")]);
    expect(splitFormulas("$$ x$$")).toEqual([text("$$ x$$")]);
    expect(splitFormulas("$$x $$")).toEqual([text("$$x $$")]);
  });

  it("treats an escaped dollar as text and keeps escaped dollars inside a formula", () => {
    expect(splitFormulas("Price \\$5 and \\$10")).toEqual([text("Price $5 and $10")]);
    expect(splitFormulas("\\$x\\$")).toEqual([text("$x$")]);
    expect(splitFormulas("$a \\$ b$")).toEqual([inline("a \\$ b")]);
    expect(splitFormulas("\\\\$x$")).toEqual([text("\\\\"), inline("x")]);
  });

  it("leaves unbalanced and empty delimiters as text", () => {
    for (const odd of ["$", "$$", "$$$", "$$$$", "a $ b", "$x", "x$", "$$x$", "$$x", "$ $", "$\n$"]) {
      expect(splitFormulas(odd).every((s) => s.kind === "text")).toBe(true);
      expect(plainText(odd).replace(/\\/g, "")).toBe(odd);
    }
    expect(splitFormulas("one $x$ and a lone $")).toEqual([text("one "), inline("x"), text(" and a lone $")]);
  });

  it("ends an inline formula on its line but lets a display formula span lines", () => {
    expect(splitFormulas("$a\nb$")).toEqual([text("$a\nb$")]);
    expect(splitFormulas("$$a\nb$$")).toEqual([display("a\nb")]);
  });

  it("does not take a very long formula", () => {
    const long = "x".repeat(MAX_TEX_LENGTH + 1);
    expect(splitFormulas(`$${long}$`)).toEqual([text(`$${long}$`)]);
    const edge = "x".repeat(MAX_TEX_LENGTH);
    expect(splitFormulas(`$${edge}$`)).toEqual([inline(edge)]);
  });

  it("is safe on hostile and odd strings and always rebuilds the same characters", () => {
    for (const s of ["$$$$$$$$", "$\\$", "\\", "\\\\\\$$x$", "$x\\", "$$\\$$$", "<script>$x$</script>", "$a$$b$", "$$a$$$b$$"]) {
      const parts = splitFormulas(s);
      expect(Array.isArray(parts)).toBe(true);
      expect(typeof plainText(s)).toBe("string");
    }
    expect(splitFormulas("$a$$b$")).toEqual([inline("a"), inline("b")]);
  });

  it("gives plain text for labels and speech", () => {
    expect(plainText("Leza $v = d/t$ e")).toBe("Leza v = d/t e");
    expect(plainText("Price \\$5")).toBe("Price $5");
    expect(plainText("$$x^2$$")).toBe("x^2");
  });

  it("keeps right-to-left text around a formula in order", () => {
    expect(splitFormulas("سرعة $v = d/t$ في الثانية")).toEqual([text("سرعة "), inline("v = d/t"), text(" في الثانية")]);
  });

  it("converts only the text between formulas and leaves the TeX alone", () => {
    const upper = (t: string) => t.toUpperCase();
    expect(mapTextSegments("deng $v = d/t$ û $$x^2$$ tê", upper)).toBe("DENG $v = d/t$ Û $$x^2$$ TÊ");
    expect(mapTextSegments("no formula, 5 $ and 10 $", upper)).toBe("NO FORMULA, 5 $ AND 10 $");
    // A dollar sign that was text stays escaped, so the result reads back as the same formulas.
    const out = mapTextSegments("cost \\$5 and $x$", upper);
    expect(out).toBe("COST \\$5 AND $x$");
    expect(splitFormulas(out)).toEqual(splitFormulas("cost \\$5 and $x$").map((p) => (p.kind === "text" ? { kind: "text", text: upper(p.text) } : p)));
  });

  it("splits a line on a separator only outside formulas, keeping the pieces as written", () => {
    expect(splitOutsideFormulas("$E = mc^2$ = enerji = ⚡", "=")).toEqual(["$E = mc^2$ ", " enerji ", " ⚡"]);
    expect(splitOutsideFormulas("$|x| = 3$ | a | $|y|$", "|")).toEqual(["$|x| = 3$ ", " a ", " $|y|$"]);
    expect(splitOutsideFormulas("a = b", "=")).toEqual(["a ", " b"]);
    expect(splitOutsideFormulas("5 $ = 10 $", "=")).toEqual(["5 $ ", " 10 $"]);
    expect(splitOutsideFormulas("", "=")).toEqual([""]);
    expect(splitOutsideFormulas("$$a = b$$", "=")).toEqual(["$$a = b$$"]);
    expect(splitOutsideFormulas("\\$a = b", "=")).toEqual(["\\$a ", " b"]);
  });
});
