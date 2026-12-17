/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * TeX to HTML + MathML with KaTeX, under strict limits. TeX is untrusted input: it comes from
 * lessons that a teacher, a model or a stranger wrote, so everything that could reach outside the
 * page is off.
 *  - `trust: false` makes \href, \url, \includegraphics and \html* commands render as an error
 *    instead of a link, an image or an attribute, so no URL (and no javascript: URL) comes out;
 *  - `maxExpand` and `maxSize` stop a macro bomb or a giant box from freezing the page;
 *  - `throwOnError: false` shows a broken formula as its own source in red, never as a crash;
 *  - every call gets a fresh macro table, so a \gdef in one formula cannot change the next.
 * KaTeX escapes text and attribute values itself; the string returned here is only ever KaTeX output.
 */
import type { KatexOptions } from "katex";

/** The part of the KaTeX module this school uses (so tests and the page can pass the real one). */
export interface KatexApi {
  renderToString(tex: string, options?: KatexOptions): string;
}

/** Longest macro expansion KaTeX may do for one formula (its default is 1000). */
export const MAX_EXPAND = 200;
/** Largest box, rule or space a formula may ask for, in em. */
export const MAX_SIZE = 20;

export function katexOptions(display: boolean): KatexOptions {
  return {
    displayMode: display,
    output: "htmlAndMathml",
    throwOnError: false,
    trust: false,
    strict: "ignore",
    maxExpand: MAX_EXPAND,
    maxSize: MAX_SIZE,
    macros: {},
  };
}

/** Renders one formula; never throws, falls back to the escaped source if KaTeX itself fails. */
export function renderTex(katex: KatexApi, tex: string, display: boolean): string {
  try {
    return katex.renderToString(tex, katexOptions(display));
  } catch {
    return `<span class="katex-error">${escapeHtml(tex)}</span>`;
  }
}

export function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
