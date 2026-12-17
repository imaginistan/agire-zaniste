/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import katex from "katex";
import { describe, expect, it } from "vitest";
import { MAX_EXPAND, katexOptions, renderTex } from "@/lib/formula/render";

/** Every element name and attribute in a piece of HTML, read without a browser. */
function parse(html: string) {
  const tags = new Set<string>();
  const attrs: { tag: string; name: string; value: string }[] = [];
  for (const m of html.matchAll(/<([a-zA-Z][a-zA-Z0-9]*)((?:\s+[a-zA-Z:-]+(?:="[^"]*")?)*)\s*\/?>/g)) {
    tags.add(m[1].toLowerCase());
    for (const a of m[2].matchAll(/\s([a-zA-Z:-]+)(?:="([^"]*)")?/g)) attrs.push({ tag: m[1].toLowerCase(), name: a[1].toLowerCase(), value: a[2] ?? "" });
  }
  // Any "<" that is not the start of a tag we just parsed would be a tag the parser missed.
  const stripped = html.replace(/<\/?[a-zA-Z][a-zA-Z0-9]*(?:\s+[a-zA-Z:-]+(?:="[^"]*")?)*\s*\/?>/g, "");
  return { tags, attrs, stray: stripped.includes("<") };
}

const SAFE_TAGS = new Set(["span", "math", "semantics", "mrow", "mi", "mn", "mo", "mtext", "msup", "msub", "msubsup", "mfrac", "msqrt", "mroot", "mover", "munder", "munderover", "mspace", "mpadded", "mstyle", "mtable", "mtr", "mtd", "annotation", "svg", "path", "line", "menclose", "mphantom", "mglyph"]);

/** KaTeX marks what it could not read in its error colour (or, for a failed parse, a katex-error span). */
const showsError = (html: string) => html.includes("katex-error") || html.includes("#cc0000");

const hostile = [
  "\\href{javascript:alert(1)}{click}",
  "\\url{javascript:alert(1)}",
  "\\includegraphics{https://example.org/x.png}",
  "\\includegraphics[width=1em]{javascript:alert(1)}",
  "\\htmlClass{x}{y}",
  "\\htmlId{x}{y}",
  "\\htmlStyle{background:url(https://example.org)}{y}",
  "\\htmlData{a=b}{y}",
  "\\text{<script>alert(1)</script>}",
  "<script>alert(1)</script>",
  "<img src=x onerror=alert(1)>",
  "\\text{<img src=x onerror=alert(1)>}",
  "x\" onmouseover=\"alert(1)",
  "\\mathrm{</span><script>alert(1)</script>}",
  "\\color{red\" onclick=\"alert(1)}{x}",
  "\\textcolor{url(javascript:alert(1))}{x}",
  "\\style{x}{y}",
  "\\unicode{x3C}script{x3E}",
  "javascript:alert(1)",
  "\\verb|<script>|",
];

describe("formula rendering (KaTeX, untrusted TeX)", () => {
  it("renders a real formula to HTML and MathML", () => {
    const html = renderTex(katex, "E = mc^2", false);
    expect(html).toContain('class="katex"');
    expect(html).toContain("<math");
    expect(html).not.toContain("katex-display");
    expect(renderTex(katex, "\\frac{a}{b}", true)).toContain("katex-display");
  });

  it("never lets a script, an event handler, a link, an image or a javascript: URL out", () => {
    for (const tex of hostile) {
      for (const display of [false, true]) {
        const html = renderTex(katex, tex, display);
        const { tags, attrs, stray } = parse(html);
        expect(stray, tex).toBe(false);
        for (const tag of tags) expect(SAFE_TAGS.has(tag), `${tex} -> <${tag}>`).toBe(true);
        for (const a of attrs) {
          expect(a.name.startsWith("on"), `${tex} -> ${a.name}`).toBe(false);
          // The only address KaTeX writes is the MathML namespace, which names a format and is never fetched.
          if (a.name === "xmlns") {
            expect(a.value).toBe("http://www.w3.org/1998/Math/MathML");
            continue;
          }
          // A title is a tooltip of plain text (KaTeX escapes it); it is only written on its error span.
          if (a.name === "title") {
            expect(html).toContain("katex-error");
            continue;
          }
          expect(["href", "src", "srcset", "action", "formaction", "xlink:href", "data", "poster"]).not.toContain(a.name);
          expect(a.value.toLowerCase(), `${tex} -> ${a.name}`).not.toMatch(/javascript:|data:text|https?:\/\//);
        }
        expect(html.toLowerCase()).not.toContain("<script");
        expect(html.toLowerCase()).not.toContain("<a ");
        expect(html.toLowerCase()).not.toContain("<img");
      }
    }
  });

  it("shows a broken or forbidden formula as its source in the error style instead of failing", () => {
    for (const tex of ["\\frac{", "\\href{https://example.org}{x}", "\\undefined", "}{"]) {
      const html = renderTex(katex, tex, false);
      expect(showsError(html)).toBe(true);
    }
  });

  it("settles macro bombs instead of hanging, within the expansion limit", () => {
    const started = Date.now();
    for (const tex of ["\\def\\a{\\a\\a}\\a", "\\def\\a{\\a}\\a", "\\gdef\\b{\\b\\b\\b}\\b"]) {
      const html = renderTex(katex, tex, false);
      expect(html.length).toBeLessThan(20_000);
      expect(showsError(html)).toBe(true);
    }
    expect(Date.now() - started).toBeLessThan(5_000);
    expect(katexOptions(false).maxExpand).toBe(MAX_EXPAND);
  });

  it("does not let one formula change the next (fresh macros every time)", () => {
    renderTex(katex, "\\gdef\\leak{LEAKED}\\leak", false);
    expect(showsError(renderTex(katex, "\\leak", false))).toBe(true);
  });

  it("caps giant boxes", () => {
    const html = renderTex(katex, "\\rule{1000em}{1000em}", false);
    expect(html).not.toMatch(/width:\s*1000em/);
  });

  it("falls back to the escaped source if the library itself throws", () => {
    const broken = { renderToString: () => { throw new Error("boom"); } };
    expect(renderTex(broken, "<b>x</b>", false)).toBe('<span class="katex-error">&lt;b&gt;x&lt;/b&gt;</span>');
  });

  it("uses the settings that keep TeX untrusted", () => {
    expect(katexOptions(false)).toMatchObject({ trust: false, throwOnError: false, output: "htmlAndMathml", displayMode: false });
    expect(katexOptions(true).displayMode).toBe(true);
  });
});
