/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Content hashes for conflict detection: "did this lesson (or this order) change since the
 * contribution was made?". Synchronous so the overlay can be resolved during render. FNV-1a (two lanes, 64 bits)
 * over the canonical JSON (keys sorted): not a security hash, and it does not need to be one — a
 * package's integrity is guarded by its SHA-256 manifest and signature (src/lib/agir), this only
 * notices honest change.
 */
import { canonicalize } from "@/credentials/encoding";

/** Two 32-bit FNV-1a lanes with different offsets, joined: 64 bits, fast on long strings (recordings). */
export function fnv1a64(text: string): string {
  let a = 0x811c9dc5;
  let b = 0x050c5d1f;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    a = Math.imul(a ^ (code & 0xff), 0x01000193);
    a = Math.imul(a ^ (code >>> 8), 0x01000193);
    b = Math.imul(b ^ (code >>> 8), 0x01000193);
    b = Math.imul(b ^ (code & 0xff), 0x01000193);
  }
  return (a >>> 0).toString(16).padStart(8, "0") + (b >>> 0).toString(16).padStart(8, "0");
}

/** The hash of any JSON value (a lesson, an order of lesson ids). */
export function contentHash(value: unknown): string {
  return fnv1a64(canonicalize(value));
}
