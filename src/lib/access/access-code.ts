/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Private-test gate. When ACCESS_CODE is set, every page requires a cookie that
 * proves the visitor typed the code; without it the app is public. Remove the
 * variable when the project launches. The cookie stores a hash, never the code.
 * ACCESS_CODE may hold several codes separated by commas, one per tester: each opens
 * the gate, and removing one from the list closes it for whoever used it.
 */
import { safeEqual } from "@/lib/security/safe-equal";

export const ACCESS_COOKIE = "school_access";
export const ACCESS_MAX_AGE = 60 * 60 * 24 * 180;

export function accessCode(): string | null {
  const code = process.env.ACCESS_CODE?.trim();
  return code ? code : null;
}

export async function accessToken(code: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`school-access:${code}`));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** The codes in an ACCESS_CODE setting: comma-separated, trimmed, empty entries dropped. */
export function codesIn(setting: string): string[] {
  return setting
    .split(",")
    .map((code) => code.trim())
    .filter((code) => code.length > 0);
}

/** The configured code that equals what was typed, or null. Every code is compared (constant time each). */
export async function matchAccessCode(typed: string, setting: string): Promise<string | null> {
  let match: string | null = null;
  for (const code of codesIn(setting)) {
    if ((await safeEqual(typed, code)) && match === null) match = code;
  }
  return match;
}

/** True when the request carries a valid access cookie for one of the configured codes (constant time each). */
export async function hasAccessCookie(cookieValue: string | undefined, setting: string): Promise<boolean> {
  if (!cookieValue) return false;
  let valid = false;
  for (const code of codesIn(setting)) {
    if (await safeEqual(cookieValue, await accessToken(code))) valid = true;
  }
  return valid;
}

/**
 * Where to send the visitor after unlocking: `next` resolved against this origin, kept only when
 * it stays on the same origin (no "//evil", "/\\evil" or "/\tevil" tricks), otherwise "/".
 */
export function safeNextPath(nextRaw: string, origin: string): string {
  let url: URL;
  try {
    url = new URL(nextRaw, origin);
  } catch {
    return "/";
  }
  if (url.origin !== origin) return "/";
  return `${url.pathname}${url.search}${url.hash}`;
}

/** The cookie's Secure flag: always in production (TLS may end at a proxy), else only on https. */
export function cookieSecure(origin: string, env: Record<string, string | undefined> = process.env): boolean {
  return env.NODE_ENV === "production" || origin.startsWith("https://");
}

/** Paths reachable without the code: the unlock page itself and what it needs to render. */
export function isPublicPath(pathname: string): boolean {
  return (
    pathname === "/unlock" ||
    pathname === "/api/unlock" ||
    pathname.startsWith("/_next/") ||
    pathname.startsWith("/fonts/") ||
    pathname.startsWith("/icons/") ||
    pathname === "/favicon.ico" ||
    pathname === "/robots.txt"
  );
}

/** Longest invite code read from a link; longer fragments are ignored. */
export const MAX_INVITE_LENGTH = 128;

/**
 * The access code carried by an invite link, `/unlock#<code>`. The code rides in the fragment,
 * which browsers never send to a server, so it stays out of request logs and referrers; the
 * unlock page posts it like a typed code. Returns null for an empty, oversized or malformed
 * fragment, and for one holding a comma (a code never does: commas separate codes in the setting).
 */
export function inviteCodeFromHash(hash: string): string | null {
  const raw = hash.startsWith("#") ? hash.slice(1) : hash;
  if (!raw) return null;
  // `#p=…` is a learning-path link (docs/DECISIONS.md #73) that a private test gate may have
  // redirected here; it is never a code, and it must not be posted to the server.
  if (raw.startsWith("p=")) return null;
  let code: string;
  try {
    code = decodeURIComponent(raw).trim();
  } catch {
    return null;
  }
  if (!code || code.length > MAX_INVITE_LENGTH || code.includes(",") || /[\u0000-\u001f\u007f]/.test(code)) return null;
  return code;
}
