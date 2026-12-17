/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * The translator's helper: one batch of segments to the model the translator chose, and the
 * validated answer back. It uses the existing LLM layer only — the translator's own endpoint or
 * the in-browser model (local-ai.ts), configured in Settings → "Your own AI". No other address is
 * reached, and only the batch's source sentences, the translator's text for them and the glossary
 * terms they contain leave the device, to the engine the translator switched on.
 *
 * The school's server model is not offered here: that would need a new route and a new network
 * call site, which the Charter's allow-list (scripts/charter-allow.json) does not have.
 */
import { getLanguage } from "@/content/registry";
import { termsIn } from "@/engine/translation/glossary";
import { readHelperReply, type HelperReply } from "@/engine/translation/helper";
import type { TranslationProject } from "@/engine/translation/project";
import type { Batch } from "@/engine/translation/queue";
import { AppError } from "@/lib/errors";
import { completeWithEndpoint, completeWithWebLlm, WEBLLM_MODELS, type LocalAiConfig } from "@/lib/llm/local-ai";
import { TRANSLATION_PROMPT } from "@/lib/llm/prompts/translation";
import type { ChatTurn } from "@/lib/llm/types";

export type Complete = (system: string, messages: ChatTurn[]) => Promise<string>;

/** The model call for the translator's own AI, or null when it is switched off. */
export function helperFor(config: LocalAiConfig | undefined, onProgress?: (ratio: number) => void): Complete | null {
  if (!config || config.mode === "off") return null;
  if (config.mode === "endpoint") return (system, messages) => completeWithEndpoint(config, system, messages);
  const model = config.webllmModel ?? WEBLLM_MODELS[0].id;
  return (system, messages) => completeWithWebLlm(model, system, messages, (_t, ratio) => onProgress?.(ratio));
}

/** The request for one batch, as it leaves the device: ids, sentences, the translator's text, matching terms. */
export function batchRequest(project: TranslationProject, batch: Batch, interfaceLanguage: string): string {
  const segments = batch.segmentIds.flatMap((id) => {
    const s = project.segments.find((x) => x.id === id);
    if (!s) return [];
    const target = project.work[id]?.target ?? "";
    return [batch.job === "check" ? { id, source: s.source, target } : { id, source: s.source }];
  });
  const glossary = project.glossary.filter((e) => segments.some((s) => termsIn(s.source, [e], project.sourceLanguage).length > 0)).slice(0, 40);
  const lang = (code: string) => ({ code, name: getLanguage(code)?.englishName ?? code });
  return JSON.stringify({ job: batch.job, from: lang(project.sourceLanguage), to: lang(project.targetLanguage), interfaceLanguage, glossary: glossary.map((e) => ({ source: e.source, target: e.target })), segments });
}

/**
 * Sends one batch and validates the answer. A reply that cannot be read at all is asked for once
 * more; a second unreadable reply fails the batch (the queue shows it and offers to try again).
 */
export async function runBatch(project: TranslationProject, batch: Batch, complete: Complete, interfaceLanguage: string): Promise<HelperReply> {
  const request = batchRequest(project, batch, interfaceLanguage);
  const sent = new Map(batch.segmentIds.map((id) => [id, project.work[id]?.target ?? ""]));
  const messages: ChatTurn[] = [{ role: "user", content: request }];
  const first = readHelperReply(await complete(TRANSLATION_PROMPT, messages), sent, project.targetLanguage);
  if (!first.unreadable) return first;
  const second = readHelperReply(
    await complete(TRANSLATION_PROMPT, [...messages, { role: "assistant", content: "(unreadable)" }, { role: "user", content: "That was not one JSON object in the shape asked for. Answer with one JSON object only." }]),
    sent,
    project.targetLanguage,
  );
  if (second.unreadable) throw new AppError("notJson", "the helper's reply could not be read");
  return second;
}
