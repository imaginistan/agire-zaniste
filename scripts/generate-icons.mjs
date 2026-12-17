/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Draws the app icons (public/icons/*) from the mark (docs/design/reference/logo/mark.svg) on the
 * --sky ground of the Çira design language. Run it after the mark changes and commit the PNGs:
 *   node scripts/generate-icons.mjs
 * "any" icons give the mark 80 % of the square; maskable icons keep it inside the 60 % safe circle
 * so launchers that cut a circle or a squircle never clip a star. app/favicon.ico is a 32 px PNG
 * wrapped in the ICO container (one directory entry; every current browser reads PNG inside ICO).
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const ROOT = join(fileURLToPath(import.meta.url), "..", "..");
const SKY = "#16203A";
const mark = readFileSync(join(ROOT, "docs/design/reference/logo/mark.svg"), "utf8");

const ICONS = [
  { file: "icon-192.png", size: 192, share: 0.8 },
  { file: "icon-512.png", size: 512, share: 0.8 },
  { file: "icon-maskable-192.png", size: 192, share: 0.6 },
  { file: "icon-maskable-512.png", size: 512, share: 0.6 },
  { file: "apple-touch-icon.png", size: 180, share: 0.76 },
];

for (const { file, size, share } of ICONS) {
  const inner = Math.round(size * share);
  const drawn = await sharp(Buffer.from(mark), { density: Math.ceil((72 * inner) / 208) * 2 })
    .resize(inner, inner)
    .png()
    .toBuffer();
  await sharp({ create: { width: size, height: size, channels: 3, background: SKY } })
    .composite([{ input: drawn, gravity: "center" }])
    .png({ compressionLevel: 9 })
    .toFile(join(ROOT, "public/icons", file));
  console.log(`public/icons/${file}  ${size}×${size}`);
}

/** A one-image ICO file holding a PNG: 6-byte header, one 16-byte directory entry, the PNG. */
function icoFromPng(png, size) {
  const header = Buffer.alloc(22);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(1, 4);
  header.writeUInt8(size, 6);
  header.writeUInt8(size, 7);
  header.writeUInt8(0, 8);
  header.writeUInt8(0, 9);
  header.writeUInt16LE(1, 10);
  header.writeUInt16LE(32, 12);
  header.writeUInt32LE(png.length, 14);
  header.writeUInt32LE(22, 18);
  return Buffer.concat([header, png]);
}

const favicon = await sharp({ create: { width: 32, height: 32, channels: 4, background: SKY } })
  .composite([{ input: await sharp(Buffer.from(mark), { density: 72 }).resize(30, 30).png().toBuffer(), gravity: "center" }])
  .png({ compressionLevel: 9 })
  .toBuffer();
writeFileSync(join(ROOT, "app/favicon.ico"), icoFromPng(favicon, 32));
console.log("app/favicon.ico  32×32");
