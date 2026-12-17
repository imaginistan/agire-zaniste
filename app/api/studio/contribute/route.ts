/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { z } from "zod";
import { lessonSchema } from "@/content/schema/lesson.schema";
import { UI_LOCALES } from "@/i18n/config";
import { readJsonLimited } from "@/lib/http/read-body";
import { catalogueEntrySchema, proposeWith } from "@/lib/llm/contribution-from-model";
import { draftForPrompt } from "@/lib/llm/lesson-from-model";
import { CONTRIBUTION_PROMPT } from "@/lib/llm/prompts/contribution";
import { getProvider } from "@/lib/llm/providers";
import { rateLimit } from "@/lib/rate-limit";
import { studioAccess } from "@/lib/studio/access";

export const dynamic = "force-dynamic";

/** The workshop strips recordings before sending, so a real request is far below this. */
const MAX_BODY_BYTES = 256 * 1024;

const bodySchema = z.strictObject({
  messages: z.array(z.strictObject({ role: z.enum(["user", "assistant"]), content: z.string().max(8000) })).min(1).max(40),
  uiLocale: z.enum(UI_LOCALES),
  lesson: lessonSchema.nullable().optional(),
  catalogue: z.array(catalogueEntrySchema).max(300).optional(),
});

/**
 * The deployment's AI proposes one contribution. Same gate as lesson generation (rate limit,
 * studio access, byte-limited body, strict schema); the lesson loses recordings and identifiers
 * again here; the answer is a validated proposal, a short question or an error code — never the
 * model's raw text. With no model configured the workshop is told to use its guided questions.
 */
export async function POST(request: Request) {
  const limited = rateLimit(request, "generate", 30);
  if (limited) return limited;
  const access = await studioAccess(request);
  if (access.response) return access.response;
  const provider = getProvider();
  if (!provider) return Response.json({ error: "no-model", fallback: "guided" }, { status: 503 });
  const body = await readJsonLimited(request, MAX_BODY_BYTES);
  if (!body.ok) return body.response;
  const parsed = bodySchema.safeParse(body.value);
  if (!parsed.success) return Response.json({ kind: "error", code: "badRequest", errors: parsed.error.issues.slice(0, 10).map((i) => i.message) }, { status: 400 });
  const { lesson, ...rest } = parsed.data;
  const result = await proposeWith((system, messages) => provider.complete(system, messages), CONTRIBUTION_PROMPT, { ...rest, lesson: lesson ? draftForPrompt(lesson) : null }, "server");
  return Response.json(result, { status: result.kind === "error" ? 422 : 200 });
}
