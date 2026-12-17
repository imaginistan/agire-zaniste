/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Provider-agnostic LLM access. Server-side only (reads secrets from env).
 *
 *   LLM_PROVIDER = openai-compatible (default) | anthropic
 *   LLM_BASE_URL = https://api.openai.com/v1 | http://localhost:11434/v1 (Ollama) | any compatible endpoint
 *   LLM_API_KEY  = key for the endpoint (optional for local servers)
 *   LLM_MODEL    = model name
 *
 * When neither LLM_BASE_URL nor LLM_API_KEY is set, `getProvider()` returns
 * null and the studio falls back to structured input (see structured-parser.ts).
 */
import type { ChatTurn, LlmProvider } from "@/lib/llm/types";
import { AppError } from "@/lib/errors";
import { assertServer } from "@/lib/security/server-only";

assertServer("lib/llm/providers");

const TIMEOUT_MS = 60_000;
/** Enough for the largest lesson; caps what one request can cost. */
const MAX_OUTPUT_TOKENS = 4096;

/**
 * The upstream's answer body goes to the server log only. The browser gets the status code:
 * provider bodies can name accounts, quotas, endpoints or models.
 */
async function upstreamError(label: string, response: Response): Promise<AppError> {
  const detail = await response.text().catch(() => "");
  console.error(`${label} returned ${response.status}`, detail.slice(0, 500));
  return new AppError("endpointStatus", `The assistant service is unavailable (HTTP ${response.status}).`, { status: response.status });
}

function withTimeout(): { signal: AbortSignal; clear: () => void } {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  return { signal: controller.signal, clear: () => clearTimeout(timer) };
}

class OpenAiCompatibleProvider implements LlmProvider {
  readonly name: string;
  constructor(
    private readonly baseUrl: string,
    private readonly apiKey: string | undefined,
    private readonly model: string,
  ) {
    this.name = `openai-compatible:${model}`;
  }

  async complete(system: string, messages: ChatTurn[]): Promise<string> {
    const { signal, clear } = withTimeout();
    try {
      const response = await fetch(`${this.baseUrl.replace(/\/$/, "")}/chat/completions`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          ...(this.apiKey ? { authorization: `Bearer ${this.apiKey}` } : {}),
        },
        body: JSON.stringify({
          model: this.model,
          temperature: 0.3,
          max_tokens: MAX_OUTPUT_TOKENS,
          messages: [{ role: "system", content: system }, ...messages],
        }),
        signal,
      });
      if (!response.ok) throw await upstreamError("LLM endpoint", response);
      const data = (await response.json()) as { choices?: { message?: { content?: string | { text?: string }[] } }[] };
      const content = data.choices?.[0]?.message?.content;
      if (typeof content === "string") return content;
      if (Array.isArray(content)) return content.map((c) => c.text ?? "").join("");
      throw new AppError("endpointNoText", "LLM endpoint returned no content");
    } finally {
      clear();
    }
  }
}

class AnthropicProvider implements LlmProvider {
  readonly name: string;
  constructor(
    private readonly apiKey: string,
    private readonly model: string,
    private readonly baseUrl = "https://api.anthropic.com",
  ) {
    this.name = `anthropic:${model}`;
  }

  async complete(system: string, messages: ChatTurn[]): Promise<string> {
    const { signal, clear } = withTimeout();
    try {
      const response = await fetch(`${this.baseUrl.replace(/\/$/, "")}/v1/messages`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-api-key": this.apiKey,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({ model: this.model, max_tokens: MAX_OUTPUT_TOKENS, temperature: 0.3, system, messages }),
        signal,
      });
      if (!response.ok) throw await upstreamError("Anthropic API", response);
      const data = (await response.json()) as { content?: { type: string; text?: string }[] };
      return (data.content ?? []).map((c) => (c.type === "text" ? (c.text ?? "") : "")).join("");
    } finally {
      clear();
    }
  }
}

export function getProvider(env: NodeJS.ProcessEnv = process.env): LlmProvider | null {
  const kind = (env.LLM_PROVIDER ?? "openai-compatible").toLowerCase();
  const model = env.LLM_MODEL;
  if (kind === "anthropic") {
    if (!env.LLM_API_KEY || !model) return null;
    return new AnthropicProvider(env.LLM_API_KEY, model, env.LLM_BASE_URL);
  }
  if (!env.LLM_BASE_URL || !model) return null;
  return new OpenAiCompatibleProvider(env.LLM_BASE_URL, env.LLM_API_KEY, model);
}
