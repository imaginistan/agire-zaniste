/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * The workshop's fallback chain, so building a lesson never stops working:
 *   1. the teacher's own AI (local endpoint or in-browser model), if configured;
 *   2. the deployment's server (its AI, or structured input on the server);
 *   3. offline: structured input + the lexicon, right here in the browser.
 * Pure orchestration with injected dependencies; notes are message keys for the chat.
 */
import { codeFromStatus, codeOf, varsOf, type ErrorCode } from "@/lib/errors";
import { generateLessonLocally, type LocalAiConfig } from "@/lib/llm/local-ai";
import { draftForPrompt } from "@/lib/llm/lesson-from-model";
import { parseStructuredLesson } from "@/lib/llm/structured-parser";
import { studioHeaders } from "@/lib/studio/protocol";
import type { GenerateLessonInput, GenerateLessonResult } from "@/lib/llm/types";

/** `reason` is an error code the interface turns into the {message} variable in the interface language. */
export type Note = { key: string; vars?: Record<string, string | number>; reason?: { code: ErrorCode; vars?: Record<string, string | number> } };


export interface ChainDeps {
  local?: LocalAiConfig;
  generateLocal?: typeof generateLessonLocally;
  fetchImpl?: typeof fetch;
  /** Download/progress ratio 0..1 of the in-browser model. */
  onProgress?: (ratio: number) => void;
  /** False when /api/studio/status said this studio may not use the server: skip it. */
  serverOpen?: boolean;
  /** The studio code kept on this device, if the deployment uses one. */
  studioCode?: string;
  /** navigator.onLine at the time of asking. */
  online?: boolean;
}

function buildHere(input: GenerateLessonInput, text: string, provider: "offline" | "device"): GenerateLessonResult {
  const parsed = parseStructuredLesson({
    text,
    language: input.language,
    level: input.level,
    type: input.type,
    subject: input.subject,
    contributorName: input.contributorName,
    today: input.today,
    uiLocale: input.uiLocale,
  });
  if (parsed.ok) return { kind: "lesson", lesson: parsed.lesson, provider };
  return { kind: "error", message: provider === "offline" ? "offline-unparsed" : "device-unparsed", code: "structuredUnparsed", errors: parsed.errors, provider };
}

export async function generateWithFallback(
  input: GenerateLessonInput,
  text: string,
  deps: ChainDeps = {},
): Promise<{ result: GenerateLessonResult; notes: Note[] }> {
  const notes: Note[] = [];
  const generateLocal = deps.generateLocal ?? generateLessonLocally;
  const fetchImpl = deps.fetchImpl ?? fetch;

  if (deps.local && deps.local.mode !== "off") {
    const result = await generateLocal(deps.local, input, { onProgress: (_text, ratio) => deps.onProgress?.(ratio) }).catch(
      (e: unknown): GenerateLessonResult => ({ kind: "error", message: e instanceof Error ? e.message : String(e), code: codeOf(e), vars: varsOf(e), provider: "local" }),
    );
    if (result && result.kind !== "error") return { result, notes };
    if (result && result.kind === "error") notes.push({ key: "studio.ai.localFailed", reason: { code: result.code ?? "generic", vars: result.vars } });
  }

  if (deps.serverOpen === false) {
    // Built here either way; the note says so only when the device is offline (the studio
    // already explains a server that does not serve studios).
    if (deps.online === false) notes.push({ key: "studio.ai.offlineFallback" });
    return { result: buildHere(input, text, deps.online === false ? "offline" : "device"), notes };
  }

  try {
    // Recordings and personal identifiers never leave the device with the draft. `uiLocale`
    // travels in the body so helper text comes back in the teacher's interface language.
    const body: GenerateLessonInput = { ...input, currentLesson: input.currentLesson ? draftForPrompt(input.currentLesson) : input.currentLesson };
    const response = await fetchImpl("/api/studio/generate", { method: "POST", headers: studioHeaders(deps.studioCode), body: JSON.stringify(body) });
    if (response.status === 401 || response.status === 503) {
      notes.push({ key: "studio.ai.serverClosed" });
      return { result: buildHere(input, text, "device"), notes };
    }
    const result = (await response.json()) as GenerateLessonResult;
    if (result.kind === "error" && !result.code) result.code = codeFromStatus(response.status);
    return { result, notes };
  } catch {
    notes.push({ key: "studio.ai.offlineFallback" });
    return { result: buildHere(input, text, "offline"), notes };
  }
}
