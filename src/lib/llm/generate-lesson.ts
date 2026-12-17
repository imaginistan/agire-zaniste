/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Turns a teacher conversation into a validated lesson. The model output is
 * never trusted: it is parsed, validated with Zod, and on failure the model is
 * asked once more with the validation errors. If that fails too, the caller
 * receives the errors and shows an editable form.
 */
import { LESSON_GENERATOR_PROMPT } from "@/lib/llm/prompts/lesson-generator";
import { generateWith } from "@/lib/llm/lesson-from-model";
import { getProvider } from "@/lib/llm/providers";
import { parseStructuredLesson } from "@/lib/llm/structured-parser";
import type { GenerateLessonInput, GenerateLessonResult } from "@/lib/llm/types";

export function hasLlmProvider(): boolean {
  return getProvider() !== null;
}

export async function generateLesson(input: GenerateLessonInput): Promise<GenerateLessonResult> {
  const provider = getProvider();
  if (!provider) {
    const last = input.messages.filter((m) => m.role === "user").at(-1)?.content ?? "";
    const parsed = parseStructuredLesson({
      text: last,
      language: input.language,
      level: input.level,
      type: input.type,
      subject: input.subject,
      contributorName: input.contributorName,
      today: input.today,
    });
    return parsed.ok
      ? { kind: "lesson", lesson: parsed.lesson, provider: "structured-input" }
      : { kind: "error", message: "structured input could not be parsed", code: "structuredFormat", errors: parsed.errors, provider: "structured-input" };
  }
  // The model name stays on the server; the studio only needs to know the answer came from here.
  return generateWith((system, messages) => provider.complete(system, messages), LESSON_GENERATOR_PROMPT, input, "server");
}
