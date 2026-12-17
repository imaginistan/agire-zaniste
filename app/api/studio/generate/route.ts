/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { z } from "zod";
import { getLanguage } from "@/content/registry";
import { LESSON_TYPES, SUBJECTS, lessonLevelSchema, lessonSchema } from "@/content/schema/lesson.schema";
import { upgradeAgeGroup } from "@/content/schema/levels";
import { readJsonLimited } from "@/lib/http/read-body";
import { generateLesson } from "@/lib/llm/generate-lesson";
import { draftForPrompt } from "@/lib/llm/lesson-from-model";
import { rateLimit } from "@/lib/rate-limit";
import { UI_LOCALES } from "@/i18n/config";
import { studioAccess } from "@/lib/studio/access";

export const dynamic = "force-dynamic";

/** The studio strips recordings before sending, so a real request is far below this. */
const MAX_BODY_BYTES = 256 * 1024;

// A page opened before levels may still send `ageGroup`: it is read as the level it stood for.
const bodySchema = z.preprocess(upgradeAgeGroup, z.strictObject({
  messages: z.array(z.strictObject({ role: z.enum(["user", "assistant"]), content: z.string().max(8000) })).min(1).max(40),
  language: z.string().max(32),
  level: lessonLevelSchema,
  type: z.enum(LESSON_TYPES),
  subject: z.enum(SUBJECTS).default("language"),
  contributorName: z.string().max(120).optional(),
  currentLesson: lessonSchema.nullable().optional(),
  /** The teacher's interface language: helper text is requested in it. */
  uiLocale: z.enum(UI_LOCALES).optional(),
  today: z.string().optional(),
}));

export async function POST(request: Request) {
  const limited = rateLimit(request, "generate", 30);
  if (limited) return limited;
  const access = await studioAccess(request);
  if (access.response) return access.response;
  const body = await readJsonLimited(request, MAX_BODY_BYTES);
  if (!body.ok) return body.response;
  const parsed = bodySchema.safeParse(body.value);
  if (!parsed.success) {
    return Response.json({ kind: "error", message: "invalid request", errors: parsed.error.issues.map((i) => i.message) }, { status: 400 });
  }
  if (!getLanguage(parsed.data.language)) {
    return Response.json({ kind: "error", message: "invalid request", errors: ["unknown language"] }, { status: 400 });
  }
  const { today: _clientDay, currentLesson, ...rest } = parsed.data;
  void _clientDay;
  const result = await generateLesson({
    ...rest,
    // Defence in depth: recordings and personal identifiers never reach a prompt, even from an old client.
    currentLesson: currentLesson ? draftForPrompt(currentLesson) : null,
    today: new Date().toISOString().slice(0, 10),
  });
  return Response.json(result, { status: result.kind === "error" ? 422 : 200 });
}
