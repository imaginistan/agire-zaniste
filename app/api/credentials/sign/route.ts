/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { contentIndex, getLanguage } from "@/content/registry";
import { curriculumSchema, type Curriculum } from "@/content/schema/lesson.schema";
import { buildCredential, moduleDefinition } from "@/credentials/credential";
import { levelFromLegacy } from "@/content/schema/levels";
import { signRequestSchema } from "@/credentials/sign-request";
import { signCredential } from "@/credentials/sign";
import { readJsonLimited } from "@/lib/http/read-body";
import { rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 2 * 1024;

/**
 * Signs a diploma with the deployment's Ed25519 key. The request names a module (language and
 * level) and carries only the salted fingerprint of the learner (signRequestSchema): no name,
 * no salt, no scores. Everything else (issuer, achievement text, lesson list) is built here from
 * the curriculum, so the signature can only ever cover a real module of this school. Without
 * ISSUER_PRIVATE_KEY the client issues an unsigned local diploma instead.
 */
export async function POST(request: Request) {
  const limited = rateLimit(request, "sign", 60);
  if (limited) return limited;
  const key = process.env.ISSUER_PRIVATE_KEY;
  if (!key) return Response.json({ unsigned: true, error: "ISSUER_PRIVATE_KEY is not configured" }, { status: 503 });

  const body = await readJsonLimited(request, MAX_BODY_BYTES);
  if (!body.ok) return body.response;
  const parsed = signRequestSchema.safeParse(body.value);
  if (!parsed.success) return Response.json({ error: "invalid request" }, { status: 400 });
  const language = getLanguage(parsed.data.language);
  if (!language) return Response.json({ error: "unknown module" }, { status: 400 });

  let curriculum: Curriculum | undefined;
  try {
    // The code was checked against the language registry, so it is a safe file name.
    const raw = await readFile(path.join(process.cwd(), "content", "curriculum", `${language.code}.json`), "utf8");
    curriculum = curriculumSchema.parse(JSON.parse(raw));
  } catch {
    curriculum = undefined;
  }
  const titles = new Map(contentIndex.lessons.filter((l) => l.language === language.code).map((l) => [l.id, l.title]));
  const definition = moduleDefinition(curriculum, { code: language.code, name: language.name }, levelFromLegacy(parsed.data.ageGroup)!, (id) => titles.get(id));
  if (!definition) return Response.json({ error: "unknown module" }, { status: 400 });

  const signed = await signCredential(buildCredential({ subjectId: parsed.data.subjectId, module: definition }), key);
  return Response.json({ credential: signed });
}
