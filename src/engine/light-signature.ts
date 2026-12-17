/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * The light signature: a package's (or poster's) SHA-256 digest drawn as an 8 × 8 grid of lights,
 * so that a person who cannot read a hash can still see that two phones hold the same thing.
 * The same digest always gives the same grid; a different digest gives a different one. It
 * follows the `sigGrid` of the design prototype (docs/design/reference/prototype.html): each of
 * the 64 hex digits is one light, bright (ember) above 10, dim (signal) above 5, unlit otherwise.
 * Pure and deterministic.
 *
 * What the signature is and is not: it shows 64 digits at about 1.5 bits each, plenty to notice
 * a damaged or swapped file by eye. It is not a security proof on its own: the full SHA-256
 * comparison and the signature check are done by the app (src/lib/agir), and the grid only
 * shows their result in a form a child can compare.
 */

/** Lights per side. */
export const SIGNATURE_SIZE = 8;

/** 0 = unlit, 1 = signal (dim), 2 = ember (bright). */
export type LightLevel = 0 | 1 | 2;

const HEX_64 = /^[0-9a-f]{64}$/;

/** The grid for a SHA-256 digest (64 lower-case hex characters): 8 rows of 8 lights. */
export function lightSignature(digestHex: string): LightLevel[][] {
  if (!HEX_64.test(digestHex)) throw new Error("light signature: the digest must be 64 lower-case hex characters (SHA-256)");
  const rows: LightLevel[][] = [];
  for (let row = 0; row < SIGNATURE_SIZE; row++) {
    const cells: LightLevel[] = [];
    for (let col = 0; col < SIGNATURE_SIZE; col++) {
      const v = parseInt(digestHex[row * SIGNATURE_SIZE + col], 16);
      cells.push(v > 10 ? 2 : v > 5 ? 1 : 0);
    }
    rows.push(cells);
  }
  return rows;
}

/** True when two digests give the same grid (what the two children compare by eye). */
export function sameSignature(a: string, b: string): boolean {
  return lightSignature(a).join("|") === lightSignature(b).join("|");
}
