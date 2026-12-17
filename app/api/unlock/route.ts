/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { ACCESS_COOKIE, ACCESS_MAX_AGE, accessCode, accessToken, cookieSecure, matchAccessCode, safeNextPath } from "@/lib/access/access-code";
import { readFormLimited } from "@/lib/http/read-body";
import { failureLimiter } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const MAX_FORM_BYTES = 4 * 1024;

/** Checks the private-test access code (form POST) and sets the access cookie. */
export async function POST(request: Request) {
  const code = accessCode();
  // Without a code there is nothing to unlock: answer 404 instead of redirecting anywhere.
  if (!code) return new Response(null, { status: 404 });
  const limiter = failureLimiter(request, "unlock", 20);
  const blocked = limiter.blocked();
  if (blocked) return blocked;
  const form = await readFormLimited(request, MAX_FORM_BYTES);
  if (!form.ok) return form.response;
  const typed = (form.value.get("code") ?? "").trim();
  const origin = new URL(request.url).origin;
  const next = safeNextPath(form.value.get("next") ?? "/", origin);
  const matched = typed ? await matchAccessCode(typed, code) : null;
  if (!matched) {
    limiter.fail();
    return Response.redirect(new URL(`/unlock?error=1&next=${encodeURIComponent(next)}`, origin), 303);
  }
  const secure = cookieSecure(origin) ? "; Secure" : "";
  return new Response(null, {
    status: 303,
    headers: {
      location: new URL(next, origin).toString(),
      "set-cookie": `${ACCESS_COOKIE}=${await accessToken(matched)}; Path=/; Max-Age=${ACCESS_MAX_AGE}; HttpOnly; SameSite=Lax${secure}`,
    },
  });
}
