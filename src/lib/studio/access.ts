/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Who may use the studio's server services (the deployment's AI and GitHub publishing).
 * There are no accounts, so authorisation is one of two shared secrets held by the server:
 *
 *   (a) the private-test gate: ACCESS_CODE is set and the request carries its cookie;
 *   (b) STUDIO_CODE is set and the request presents it in the x-studio-code header. The teacher
 *       types it once in the studio and it stays on that device (IndexedDB settings).
 *
 * With neither, the routes answer "not configured" and the studio uses its offline paths
 * (lexicon-built lessons, the teacher's own AI, downloading the lesson file). Wrong codes are
 * rate-limited per client address, and compared in constant time.
 */
import { ACCESS_COOKIE, hasAccessCookie } from "@/lib/access/access-code";
import { failureLimiter } from "@/lib/rate-limit";
import { safeEqual } from "@/lib/security/safe-equal";
import { STUDIO_CODE_HEADER, type StudioStatus } from "@/lib/studio/protocol";

export { STUDIO_CODE_HEADER };
/** Shorter codes are ignored (treated as not configured): they could be guessed. */
export const MIN_STUDIO_CODE_LENGTH = 12;
const MAX_PRESENTED_LENGTH = 256;

export type StudioState = StudioStatus["studio"];

export interface StudioAccess {
  state: StudioState;
  /** A code was presented and it was wrong. */
  wrongCode: boolean;
  /** Set when the request may not continue (401, 429 or 503). */
  response: Response | null;
}

type StudioEnv = Record<string, string | undefined>;

export function configuredStudioCode(env: StudioEnv = process.env): string | null {
  const code = env.STUDIO_CODE?.trim();
  return code && code.length >= MIN_STUDIO_CODE_LENGTH ? code : null;
}

function cookieValue(header: string | null, name: string): string | undefined {
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const index = part.indexOf("=");
    if (index > 0 && part.slice(0, index).trim() === name) return part.slice(index + 1).trim();
  }
  return undefined;
}

function deny(state: StudioState, wrongCode: boolean): Response {
  if (state === "not-configured") return Response.json({ error: "studio-not-configured", fallback: "offline" }, { status: 503 });
  return Response.json({ error: wrongCode ? "studio-code-wrong" : "studio-code-required" }, { status: 401 });
}

export async function studioAccess(request: Request, env: StudioEnv = process.env): Promise<StudioAccess> {
  const gate = env.ACCESS_CODE?.trim() || null;
  if (gate && (await hasAccessCookie(cookieValue(request.headers.get("cookie"), ACCESS_COOKIE), gate))) {
    return { state: "open", wrongCode: false, response: null };
  }
  const code = configuredStudioCode(env);
  if (!code) return { state: "not-configured", wrongCode: false, response: deny("not-configured", false) };

  const presented = request.headers.get(STUDIO_CODE_HEADER)?.trim();
  if (!presented) return { state: "locked", wrongCode: false, response: deny("locked", false) };
  const limiter = failureLimiter(request, "studio-code", 10, env);
  const blocked = limiter.blocked();
  if (blocked) return { state: "locked", wrongCode: false, response: blocked };
  if (presented.length <= MAX_PRESENTED_LENGTH && (await safeEqual(presented, code))) {
    return { state: "open", wrongCode: false, response: null };
  }
  limiter.fail();
  return { state: "locked", wrongCode: true, response: deny("locked", true) };
}
