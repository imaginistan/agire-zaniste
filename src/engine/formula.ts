/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Formulas in lesson and book text (pure). Text that a teacher, a model or a stranger wrote may
 * hold `$x^2$` (inline) and `$$\frac{a}{b}$$` (display). This tokenizer only finds them; it never
 * turns TeX into anything (src/lib/formula does that, with KaTeX, under strict limits).
 *
 * The rules are the ones that keep money from becoming mathematics:
 *  - the opening `$` is followed by something that is not a space, and the closing `$` is preceded
 *    by something that is not a space, so "5 $ and 10 $" and "costs $5 and $10" stay text;
 *  - an inline closing `$` is not followed by a digit ("$5, $10" is text);
 *  - `\$` is a plain dollar sign and never opens or closes a formula;
 *  - a delimiter without its partner stays text, as does an empty pair;
 *  - inline formulas end on the same line; display formulas may span lines;
 *  - a formula longer than MAX_TEX_LENGTH is left as text.
 */

export const MAX_TEX_LENGTH = 500;

export type Segment = { kind: "text"; text: string } | { kind: "math"; tex: string; display: boolean };

const isSpace = (ch: string | undefined) => ch !== undefined && /\s/u.test(ch);
const isDigit = (ch: string | undefined) => ch !== undefined && ch >= "0" && ch <= "9";

/** Index of the `$` that closes a formula opened before `from`, or -1. */
function findClose(text: string, from: number, display: boolean): number {
  for (let j = from; j < text.length; j++) {
    const ch = text[j];
    if (ch === "\\") {
      j++; // an escaped character, including `\$`, never closes
      continue;
    }
    if (!display && ch === "\n") return -1;
    if (ch !== "$") continue;
    if (j === from) return -1; // empty
    if (isSpace(text[j - 1])) continue;
    if (display) {
      if (text[j + 1] === "$") return j;
    } else if (!isDigit(text[j + 1])) {
      return j;
    }
  }
  return -1;
}

interface Span {
  start: number;
  end: number;
  tex: string;
  display: boolean;
}

/** Where the formulas are: the character ranges of every `$…$` and `$$…$$` that follows the rules above. */
function scan(text: string): Span[] {
  const spans: Span[] = [];
  let i = 0;
  while (i < text.length) {
    const ch = text[i];
    if (ch === "\\") {
      i += text[i + 1] === "$" || text[i + 1] === "\\" ? 2 : 1;
      continue;
    }
    if (ch !== "$") {
      i += 1;
      continue;
    }
    const display = text[i + 1] === "$";
    const start = i + (display ? 2 : 1);
    if (start >= text.length || isSpace(text[start])) {
      i = start;
      continue;
    }
    const close = findClose(text, start, display);
    const tex = close < 0 ? "" : text.slice(start, close);
    if (close < 0 || tex.length > MAX_TEX_LENGTH) {
      i = start;
      continue;
    }
    const end = close + (display ? 2 : 1);
    spans.push({ start: i, end, tex, display });
    i = end;
  }
  return spans;
}

/** Text between formulas: `\\$` is a dollar sign; every other character stays as written. */
function unescape(raw: string): string {
  let out = "";
  for (let i = 0; i < raw.length; i++) {
    if (raw[i] === "\\" && raw[i + 1] === "$") {
      out += "$";
      i += 1;
    } else if (raw[i] === "\\" && raw[i + 1] === "\\") {
      out += "\\\\";
      i += 1;
    } else {
      out += raw[i];
    }
  }
  return out;
}

export function splitFormulas(text: string): Segment[] {
  const out: Segment[] = [];
  let at = 0;
  const textUntil = (end: number) => {
    const plain = unescape(text.slice(at, end));
    if (plain) out.push({ kind: "text", text: plain });
  };
  for (const span of scan(text)) {
    textUntil(span.start);
    out.push({ kind: "math", tex: span.tex, display: span.display });
    at = span.end;
  }
  textUntil(text.length);
  return out;
}

/**
 * Splits `text` at every `separator` that is not inside a formula, and returns the pieces exactly
 * as written (formulas and escapes untouched). For line formats where "=" or "|" separate fields,
 * so that `$E = mc^2$` stays one field.
 */
export function splitOutsideFormulas(text: string, separator: string): string[] {
  const parts: string[] = [];
  let from = 0;
  let search = 0;
  const spans = scan(text);
  while (search <= text.length - separator.length) {
    const inside = spans.find((s) => search >= s.start && search < s.end);
    if (inside) {
      search = inside.end;
      continue;
    }
    if (text.startsWith(separator, search)) {
      parts.push(text.slice(from, search));
      search += separator.length;
      from = search;
    } else {
      search += 1;
    }
  }
  parts.push(text.slice(from));
  return parts;
}

/** True when the text holds at least one formula (cheap check before any KaTeX is loaded). */
export function hasFormula(text: string | undefined): boolean {
  return !!text && text.includes("$") && splitFormulas(text).some((s) => s.kind === "math");
}

/**
 * The text without its delimiters, for places that cannot show typesetting (labels, speech):
 * escaped dollars become dollars and a formula is its TeX source.
 */
export function plainText(text: string): string {
  return splitFormulas(text)
    .map((s) => (s.kind === "text" ? s.text : s.tex))
    .join("");
}

/**
 * Applies `convert` (a script conversion, say) to the text between formulas and leaves every
 * formula exactly as written, so TeX is never transliterated or given other digits. A dollar sign
 * in the converted text is written as \$ again, so the result reads back the same way. Text
 * without a formula goes through `convert` whole, unchanged.
 */
export function mapTextSegments(text: string, convert: (part: string) => string): string {
  if (!hasFormula(text)) return convert(text);
  return splitFormulas(text)
    .map((s) => {
      if (s.kind === "text") return convert(s.text).replace(/\$/g, "\\$");
      return s.display ? `$$${s.tex}$$` : `$${s.tex}$`;
    })
    .join("");
}
