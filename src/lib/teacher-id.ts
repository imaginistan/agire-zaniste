/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * A private teacher identity that needs no account and reveals nothing about the person.
 *
 * The teacher's device creates a random secret key once. The public teacher id is a short
 * hash of that key ("t-" + 10 base32 characters) and is written into every lesson the
 * teacher publishes, so lessons by the same pen name are linked and two teachers who
 * happen to share a name are never confused. Nobody can get from the id back to the key
 * or to the person. If the teacher ever wants to prove "these lessons are mine", they show
 * the key: anyone can recompute the id from it (verifyTeacherKey). Losing the key only
 * loses that proof, never the lessons.
 */
import { project } from "@config/project";

const ALPHABET = "abcdefghijklmnopqrstuvwxyz234567";

export const TEACHER_ID_PATTERN = /^t-[a-z2-7]{10}$/;

function base32(bytes: Uint8Array): string {
  let bits = 0;
  let value = 0;
  let out = "";
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += ALPHABET[(value << (5 - bits)) & 31];
  return out;
}

/** Strips grouping dashes and spaces, so a key typed back from paper still works. */
export function normalizeTeacherKey(key: string): string {
  return key.toLowerCase().replace(/[^a-z2-7]/g, "");
}

/** 120 random bits, shown as 6 groups of 4 characters: "k7qa-…". */
export function createTeacherKey(random: (bytes: Uint8Array<ArrayBuffer>) => Uint8Array = (b) => crypto.getRandomValues(b)): string {
  const raw = base32(random(new Uint8Array(15)));
  return raw.match(/.{1,4}/g)!.join("-");
}

export async function teacherIdFromKey(key: string): Promise<string> {
  const data = new TextEncoder().encode(`${project.slug}:teacher-id:${normalizeTeacherKey(key)}`);
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", data));
  return `t-${base32(digest).slice(0, 10)}`;
}

export async function verifyTeacherKey(key: string, teacherId: string): Promise<boolean> {
  return normalizeTeacherKey(key).length === 24 && (await teacherIdFromKey(key)) === teacherId;
}
