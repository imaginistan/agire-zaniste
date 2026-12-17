/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { isPublishConfigured } from "@/lib/github/publish-lesson";
import { hasLlmProvider } from "@/lib/llm/generate-lesson";
import { studioAccess } from "@/lib/studio/access";

export const dynamic = "force-dynamic";

/**
 * Tells the studio whether it may use this server and which optional services it has.
 * Booleans only (no provider or model names), and the services are reported only to a studio
 * that is authorised: "open", "locked" (send the studio code) or "not-configured" (use the
 * offline paths). A request that presents a wrong code learns `wrongCode: true`.
 */
export async function GET(request: Request) {
  const access = await studioAccess(request);
  if (access.response?.status === 429) return access.response;
  const open = access.state === "open";
  return Response.json(
    { studio: access.state, wrongCode: access.wrongCode, llm: open && hasLlmProvider(), github: open && isPublishConfigured() },
    { headers: { "cache-control": "no-store" } },
  );
}
