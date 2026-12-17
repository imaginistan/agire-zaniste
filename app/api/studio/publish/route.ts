/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { z } from "zod";
import { getLanguage } from "@/content/registry";
import { lessonSchema } from "@/content/schema/lesson.schema";
import { LessonPackageError, packageLesson } from "@/lib/github/package-lesson";
import { isPublishConfigured, publishLesson } from "@/lib/github/publish-lesson";
import { readJsonLimited } from "@/lib/http/read-body";
import { rateLimit } from "@/lib/rate-limit";
import { studioAccess } from "@/lib/studio/access";

export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 5 * 1024 * 1024;

const bodySchema = z.strictObject({
  lesson: lessonSchema,
  /** Honeypot: real clients always send an empty string. */
  website: z.literal(""),
  /** The teacher ticked "this record is permanent and cannot be deleted later". */
  permanenceConsent: z.literal(true),
  /** DCO 1.1 + community relicensing permission (CONTRIBUTING.md), confirmed by the teacher. */
  contributionStatement: z.literal(true),
});

export async function POST(request: Request) {
  const limited = rateLimit(request, "publish", 10);
  if (limited) return limited;
  const access = await studioAccess(request);
  if (access.response) return access.response;
  if (!isPublishConfigured()) return Response.json({ fallback: "zip", error: "GitHub publishing is not configured on this server" }, { status: 503 });

  const body = await readJsonLimited(request, MAX_BODY_BYTES);
  if (!body.ok) return body.response;
  const parsed = bodySchema.safeParse(body.value);
  if (!parsed.success) {
    return Response.json({ error: "invalid lesson", errors: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`) }, { status: 400 });
  }
  if (!getLanguage(parsed.data.lesson.language)) return Response.json({ error: "unknown language" }, { status: 400 });
  try {
    packageLesson(parsed.data.lesson);
  } catch (error) {
    if (error instanceof LessonPackageError) return Response.json({ error: "invalid lesson", errors: [error.message] }, { status: 400 });
    throw error;
  }

  try {
    const result = await publishLesson(parsed.data.lesson);
    return Response.json(result);
  } catch (error) {
    // The details (repository names, GitHub's own message) stay in the server log.
    console.error("studio publish failed", error);
    return Response.json({ error: "publish-failed" }, { status: 502 });
  }
}
