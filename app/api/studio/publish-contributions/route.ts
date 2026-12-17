/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { curriculumSchema, lessonSchema } from "@/content/schema/lesson.schema";
import { findLessonEntry } from "@/content/registry";
import { parseContribution } from "@/engine/contrib/schema";
import { isPublishConfigured } from "@/lib/github/publish-lesson";
import { publishContributions } from "@/lib/contrib/publish";
import { publishContributionsBodySchema } from "@/lib/contrib/publish-types";
import { contributionPullRequest } from "@/lib/contrib/pull-request";
import { readJsonLimited } from "@/lib/http/read-body";
import { LANGUAGE_CODE_PATTERN } from "@/content/schema/lesson.schema";
import { rateLimit } from "@/lib/rate-limit";
import { studioAccess } from "@/lib/studio/access";

export const dynamic = "force-dynamic";

/** Recordings travel inside; fifty contributions with recordings stay below this. */
const MAX_BODY_BYTES = 8 * 1024 * 1024;

function loadLesson(language: string, id: string) {
  const entry = findLessonEntry(language, id);
  if (!entry) return null;
  try {
    return lessonSchema.parse(JSON.parse(readFileSync(path.join(process.cwd(), "content", entry.path), "utf8")));
  } catch {
    return null;
  }
}

function loadCurriculum(language: string) {
  if (!LANGUAGE_CODE_PATTERN.test(language)) return null;
  try {
    return curriculumSchema.parse(JSON.parse(readFileSync(path.join(process.cwd(), "content", "curriculum", `${language}.json`), "utf8")));
  } catch {
    return null;
  }
}

function shippedBooks(language: string): string[] {
  if (!LANGUAGE_CODE_PATTERN.test(language)) return [];
  const dir = path.join(process.cwd(), "content", "library", language);
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .map((f) => f.slice(0, -5));
}

/**
 * "Send to the school": one pull request with the teacher's contributions. The same gate as
 * lesson publishing (rate limit, studio access, GitHub configured, byte-limited body, strict
 * schema, consent and honeypot); every contribution is parsed again on its own (no stripped
 * fields) and must apply to the shipped content. GitHub's answers stay in the server log.
 */
export async function POST(request: Request) {
  const limited = rateLimit(request, "publish", 10);
  if (limited) return limited;
  const access = await studioAccess(request);
  if (access.response) return access.response;
  if (!isPublishConfigured()) return Response.json({ fallback: "zip", error: "GitHub publishing is not configured on this server" }, { status: 503 });

  const body = await readJsonLimited(request, MAX_BODY_BYTES);
  if (!body.ok) return body.response;
  const parsed = publishContributionsBodySchema.safeParse(body.value);
  if (!parsed.success) return Response.json({ error: "invalid request", errors: parsed.error.issues.slice(0, 20).map((i) => `${i.path.join(".")}: ${i.message}`) }, { status: 400 });
  const raw = (body.value as { contributions: unknown[] }).contributions;
  const strict = raw.map(parseContribution);
  const bad = strict.flatMap((r, i) => (r.ok ? [] : r.errors.slice(0, 5).map((e) => `contributions.${i}.${e}`)));
  if (bad.length) return Response.json({ error: "invalid request", errors: bad }, { status: 400 });
  const contributions = strict.flatMap((r) => (r.ok ? [r.contribution] : []));

  const pr = contributionPullRequest({ contributions, loadLesson, loadCurriculum, shippedBooks });
  if (pr.problems.length) return Response.json({ error: "does-not-apply", errors: pr.problems.slice(0, 20) }, { status: 409 });
  try {
    return Response.json(await publishContributions(pr, contributions[0].author));
  } catch (error) {
    console.error("contributions publish failed", error);
    return Response.json({ error: "publish-failed" }, { status: 502 });
  }
}
