/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * The fallback chain for contributions, like the lesson builder's (fallback-chain.ts):
 *   1. the teacher's own AI (local endpoint or in-browser model), if configured;
 *   2. the deployment's AI, when /api/studio/status says it is open and has one;
 *   3. no model: the answer is `none` and the workshop offers its guided questions instead.
 * Recordings and identifiers never reach a prompt: the lesson goes through draftForPrompt first.
 */
import { completeWithEndpoint, completeWithWebLlm, WEBLLM_MODELS, type LocalAiConfig } from "@/lib/llm/local-ai";
import { CONTRIBUTION_PROMPT } from "@/lib/llm/prompts/contribution";
import { proposeWith, type ContributionRequest, type ProposalResult } from "@/lib/llm/contribution-from-model";
import { draftForPrompt } from "@/lib/llm/lesson-from-model";
import type { Note } from "@/lib/llm/fallback-chain";
import { studioHeaders } from "@/lib/studio/protocol";
import type { ChatTurn } from "@/lib/llm/types";

export type ChainResult = ProposalResult | { kind: "none"; provider: "none" };

export interface ContributionChainDeps {
  local?: LocalAiConfig;
  /** Replaces the local model call (tests). */
  completeLocal?: (config: LocalAiConfig, system: string, messages: ChatTurn[]) => Promise<string>;
  fetchImpl?: typeof fetch;
  /** The server serves this studio and has a model (status.studio === "open" && status.llm). */
  serverLlm?: boolean;
  studioCode?: string;
  onProgress?: (ratio: number) => void;
}

function defaultLocal(onProgress?: (ratio: number) => void) {
  return (config: LocalAiConfig, system: string, messages: ChatTurn[]) =>
    config.mode === "endpoint" ? completeWithEndpoint(config, system, messages) : completeWithWebLlm(config.webllmModel ?? WEBLLM_MODELS[0].id, system, messages, (_t, r) => onProgress?.(r));
}

/** The request as it may leave the device: the lesson without recordings or identifiers. */
export function requestForModel(input: ContributionRequest): ContributionRequest {
  return { ...input, lesson: input.lesson ? draftForPrompt(input.lesson) : null };
}

export async function proposeWithFallback(input: ContributionRequest, deps: ContributionChainDeps = {}): Promise<{ result: ChainResult; notes: Note[] }> {
  const notes: Note[] = [];
  const safe = requestForModel(input);
  if (deps.local && deps.local.mode !== "off") {
    const local = deps.local;
    const complete = deps.completeLocal ?? defaultLocal(deps.onProgress);
    const result = await proposeWith((s, m) => complete(local, s, m), CONTRIBUTION_PROMPT, safe, "local-ai");
    if (result.kind !== "error") return { result, notes };
    notes.push({ key: "studio.ai.localFailed", reason: { code: result.code } });
  }
  if (!deps.serverLlm) return { result: { kind: "none", provider: "none" }, notes };
  try {
    const response = await (deps.fetchImpl ?? fetch)("/api/studio/contribute", { method: "POST", headers: studioHeaders(deps.studioCode), body: JSON.stringify(safe) });
    if (response.status === 401 || response.status === 503) {
      notes.push({ key: "studio.ai.serverClosed" });
      return { result: { kind: "none", provider: "none" }, notes };
    }
    const result = (await response.json()) as ProposalResult;
    return { result, notes };
  } catch {
    notes.push({ key: "studio.ai.offlineFallback" });
    return { result: { kind: "none", provider: "none" }, notes };
  }
}
