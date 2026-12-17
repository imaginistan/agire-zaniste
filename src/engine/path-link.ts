/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * A learning path in a link (docs/DECISIONS.md #73): `{origin}/{locale}/path/open#p=<payload>`.
 * The payload is the UTF-8 JSON of a path file (the `agir-path` format of guided-path.ts), written
 * as base64url without padding. It rides in the fragment, so it never reaches a server, a log or
 * a referrer. A link is at most 8000 characters; a longer path is shared as a file instead.
 *
 * The link is untrusted input. `pathFileFromHash` never throws, refuses anything outside the
 * strict base64url alphabet before it decodes, and passes the JSON through the same schema as a
 * path file opened from disk. Fields the schema does not know (a learner's name, done marks, ids,
 * anything else) are dropped, exactly as they are for a file.
 */
import { PATH_FILE_FORMAT, pathFileSchema, type PathFile } from "./guided-path";

/** The most characters a whole link may have. */
export const PATH_LINK_MAX = 8000;

/** The fragment key that holds the payload: `#p=…`. */
export const PATH_LINK_KEY = "p";

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
const STRICT = /^[A-Za-z0-9_-]+$/;

/** The file as it is written into a link: known fields only, in a fixed order. */
function canonical(file: PathFile): PathFile {
  return {
    format: PATH_FILE_FORMAT,
    version: 1,
    title: file.title,
    language: file.language,
    steps: file.steps.map((s): PathFile["steps"][number] => {
      switch (s.kind) {
        case "lesson":
        case "book":
          return { kind: s.kind, language: s.language, ref: s.ref };
        case "video":
          return { kind: "video", ref: s.ref };
        case "task":
          return { kind: "task", text: s.text };
      }
    }),
  };
}

function toBase64Url(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const n = (bytes[i] << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0);
    out += ALPHABET[(n >> 18) & 63] + ALPHABET[(n >> 12) & 63];
    if (i + 1 < bytes.length) out += ALPHABET[(n >> 6) & 63];
    if (i + 2 < bytes.length) out += ALPHABET[n & 63];
  }
  return out;
}

/** Bytes of a base64url string without padding; undefined when it is not exactly such a string. */
function fromBase64Url(text: string): Uint8Array | undefined {
  if (!STRICT.test(text) || text.length % 4 === 1) return undefined;
  const bytes = new Uint8Array(Math.floor((text.length * 3) / 4));
  let written = 0;
  for (let i = 0; i < text.length; i += 4) {
    const chunk = text.slice(i, i + 4);
    let n = 0;
    for (let j = 0; j < 4; j++) n = (n << 6) | (j < chunk.length ? ALPHABET.indexOf(chunk[j]) : 0);
    bytes[written++] = (n >> 16) & 255;
    if (chunk.length > 2) bytes[written++] = (n >> 8) & 255;
    if (chunk.length > 3) bytes[written++] = n & 255;
  }
  // Only the canonical spelling is accepted: spare bits in the last character must be zero.
  return toBase64Url(bytes) === text ? bytes : undefined;
}

/** The payload of a link: the path file as compact JSON, in UTF-8, as base64url without padding. */
export function pathLinkPayload(file: PathFile): string {
  return toBase64Url(new TextEncoder().encode(JSON.stringify(canonical(file))));
}

export type PathLinkResult = { ok: true; url: string } | { ok: false; reason: "too-long" };

/** The link for a path file, or `too-long` when it would be more than PATH_LINK_MAX characters. */
export function pathLink(file: PathFile, origin: string, locale: string): PathLinkResult {
  const url = `${origin.replace(/\/+$/, "")}/${encodeURIComponent(locale)}/path/open#${PATH_LINK_KEY}=${pathLinkPayload(file)}`;
  return url.length > PATH_LINK_MAX ? { ok: false, reason: "too-long" } : { ok: true, url };
}

export type PathHashProblem = "missing" | "too-long" | "malformed" | "invalid";
export type PathHashResult = { ok: true; file: PathFile } | { ok: false; reason: PathHashProblem };

/**
 * Reads `#p=<payload>` (the `window.location.hash`). `missing`: no payload at all; `too-long`:
 * longer than a link may be, refused before any decoding; `malformed`: not strict base64url, not
 * UTF-8, or not JSON; `invalid`: JSON that is not a path file. It never throws.
 */
export function pathFileFromHash(hash: string): PathHashResult {
  const raw = typeof hash === "string" ? (hash.startsWith("#") ? hash.slice(1) : hash) : "";
  const prefix = `${PATH_LINK_KEY}=`;
  if (!raw.startsWith(prefix) || raw.length === prefix.length) return { ok: false, reason: "missing" };
  const payload = raw.slice(prefix.length);
  if (payload.length > PATH_LINK_MAX) return { ok: false, reason: "too-long" };
  const bytes = fromBase64Url(payload);
  if (!bytes) return { ok: false, reason: "malformed" };
  let value: unknown;
  try {
    value = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch {
    return { ok: false, reason: "malformed" };
  }
  const parsed = pathFileSchema.safeParse(value);
  return parsed.success ? { ok: true, file: parsed.data } : { ok: false, reason: "invalid" };
}
