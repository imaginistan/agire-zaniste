/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Copies the KaTeX fonts (woff2 only) and a stylesheet that points at them into this school's own
 * folders, so that formulas never need another address (docs/DECISIONS.md, "Formulas with KaTeX").
 *   npm run katex:sync
 * Writes public/fonts/katex/*.woff2 and public/fonts/katex/katex.css. The stylesheet lives under
 * /fonts/ on purpose: the service worker keeps that folder for offline use. After running it,
 * `npm run check:credits -- --hash` prints the hashes for CREDITS.json.
 */
import { copyFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(fileURLToPath(import.meta.url), "..", "..");
const SOURCE = join(ROOT, "node_modules", "katex", "dist");
const TARGET = join(ROOT, "public", "fonts", "katex");

mkdirSync(TARGET, { recursive: true });
const fonts = readdirSync(join(SOURCE, "fonts")).filter((f) => f.endsWith(".woff2"));
for (const font of fonts) copyFileSync(join(SOURCE, "fonts", font), join(TARGET, font));

// Keep only the woff2 source of every @font-face, and point it at our own folder.
const css = readFileSync(join(SOURCE, "katex.min.css"), "utf8")
  .replace(/,url\(fonts\/[^)]+\.woff\) format\("woff"\),url\(fonts\/[^)]+\.ttf\) format\("truetype"\)/g, "")
  .replace(/url\(fonts\//g, "url(/fonts/katex/");
if (/\.(woff|ttf)\b/.test(css.replace(/\.woff2/g, ""))) throw new Error("katex.css still names a font that is not woff2");
if (/https?:\/\//.test(css)) throw new Error("katex.css names another address");
writeFileSync(join(TARGET, "katex.css"), css);
console.log(`katex:sync: ${fonts.length} woff2 fonts and katex.css written to public/fonts/katex`);
